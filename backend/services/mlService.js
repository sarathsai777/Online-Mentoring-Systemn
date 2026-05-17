const axios = require('axios');
const PreviousSemesterMarks = require('../models/PreviousSemesterMarks');
const FinalSemesterPrediction = require('../models/FinalSemesterPrediction');
const Student = require('../models/Student');
const Performance = require('../models/Performance');
const RiskGroup = require('../models/RiskGroup');
const RiskGroupMember = require('../models/RiskGroupMember');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

class MLService {
    constructor() {
        this.isTrained = false;
        this.modelVersion = 'v1.0';
    }

    // Train the ML model using historical data by calling Python ML service
    async trainModel() {
        try {
            console.log('Calling Python ML service to train model...');
            // The Python service handles fetching data directly from MongoDB if accessible,
            // or we could pass data. But Python app.py expects to connect to DB itself
            // or use synthetic data.
            const response = await axios.post(`${ML_SERVICE_URL}/train`);
            this.isTrained = true;

            console.log(`Model trained successfully: ${response.data.message}`);

            return {
                success: true,
                samples: response.data.samples_used || 0,
                version: this.modelVersion,
                message: response.data.message
            };
        } catch (error) {
            console.error('Error training ML model:', error.message);
            throw new Error(`Failed to train ML model: ${error.message}`);
        }
    }

    // Predict GPA for a single student by calling Python ML service
    async predictStudentGPA(studentId, semester) {
        try {
            // Get student's previous semester marks
            const previousMarks = await PreviousSemesterMarks.findOne({
                studentId,
                semester: semester - 1
            });

            if (!previousMarks) {
                throw new Error('No previous semester data found for this student');
            }

            // Get current performance data
            const currentPerformance = await Performance.findOne({
                studentId,
                semester
            });

            // Call Python ML service
            const response = await axios.post(`${ML_SERVICE_URL}/predict`, {
                mid1: previousMarks.mid1 || 0,
                mid2: previousMarks.mid2 || 0,
                internal: previousMarks.internal || 0
            });

            const predictedGPA = response.data.predictedFinalGPA;
            const riskLevel = response.data.riskLevel;
            const confidence = response.data.predictionConfidence;

            // Save prediction
            const prediction = new FinalSemesterPrediction({
                studentId,
                semester,
                predictedFinalGPA: predictedGPA,
                riskLevel,
                predictionConfidence: confidence,
                modelVersion: this.modelVersion,
                features: {
                    mid1: previousMarks.mid1,
                    mid2: previousMarks.mid2,
                    internal: previousMarks.internal,
                    assignments: previousMarks.assignments,
                    labMarks: previousMarks.labMarks,
                    attendancePercentage: currentPerformance?.attendancePercentage || 0,
                    previousSgpa: previousMarks.sgpa
                }
            });

            await prediction.save();

            return {
                studentId,
                semester,
                predictedGPA,
                riskLevel,
                confidence,
                features: prediction.features
            };

        } catch (error) {
            console.error('Error predicting student GPA:', error.message);
            if (error.response && error.response.status === 503) {
                this.isTrained = false;
                throw new Error('ML Model is not trained. Please train the model first.');
            }
            throw new Error(`Failed to predict GPA: ${error.message}`);
        }
    }

    // Predict GPA for all students under a mentor
    async predictAllStudentsForMentor(mentorId, semester) {
        try {
            // Get all students under this mentor
            const students = await Student.find({
                mentorId,
                isActive: true
            }).populate('userId', 'name email');

            const predictions = [];
            const errors = [];

            for (const student of students) {
                try {
                    const prediction = await this.predictStudentGPA(student._id, semester);
                    predictions.push({
                        ...prediction,
                        studentName: student.userId.name,
                        jntuNo: student.jntuNo,
                        branch: student.branch
                    });
                } catch (error) {
                    errors.push({
                        studentId: student._id,
                        studentName: student.userId.name,
                        error: error.message
                    });
                }
            }

            return {
                success: true,
                predictions,
                errors,
                totalStudents: students.length,
                successfulPredictions: predictions.length,
                failedPredictions: errors.length
            };

        } catch (error) {
            console.error('Error predicting all students for mentor:', error);
            throw error;
        }
    }

    // Get predictions for mentor's students
    async getPredictionsForMentor(mentorId, semester) {
        try {
            const students = await Student.find({
                mentorId,
                isActive: true
            }).select('_id');

            const studentIds = students.map(s => s._id);

            const predictions = await FinalSemesterPrediction.find({
                studentId: { $in: studentIds },
                semester
            })
                .populate('studentId', 'jntuNo branch')
                .populate({
                    path: 'studentId',
                    populate: { path: 'userId', select: 'name email' }
                })
                .sort({ predictedFinalGPA: -1 });

            // Calculate statistics
            const stats = {
                totalStudents: predictions.length,
                highRisk: predictions.filter(p => p.riskLevel === 'HIGH').length,
                mediumRisk: predictions.filter(p => p.riskLevel === 'MEDIUM').length,
                lowRisk: predictions.filter(p => p.riskLevel === 'LOW').length,
                averageGPA: predictions.length > 0
                    ? predictions.reduce((sum, p) => sum + p.predictedFinalGPA, 0) / predictions.length
                    : 0,
                averageConfidence: predictions.length > 0
                    ? predictions.reduce((sum, p) => sum + p.predictionConfidence, 0) / predictions.length
                    : 0
            };

            return {
                predictions,
                stats
            };

        } catch (error) {
            console.error('Error getting predictions for mentor:', error);
            throw error;
        }
    }

    // Create risk groups using clustering by calling Python ML service
    async createRiskGroups(mentorId, semester) {
        try {
            // Get high-risk students for this mentor
            const predictions = await FinalSemesterPrediction.find({
                riskLevel: 'HIGH',
                semester
            })
                .populate('studentId')
                .populate({
                    path: 'studentId',
                    populate: { path: 'userId', select: 'name email' }
                });

            // Filter by mentor
            const mentorStudents = predictions.filter(p =>
                p.studentId.mentorId?.toString() === mentorId.toString()
            );

            if (mentorStudents.length === 0) {
                return {
                    success: true,
                    message: 'No high-risk students found for this mentor',
                    groups: []
                };
            }

            // Prepare payload for Python ML service
            const clusterPayload = mentorStudents.map(p => ({
                studentId: p.studentId._id.toString(),
                mid1: p.features?.mid1 || 0,
                mid2: p.features?.mid2 || 0,
                internal: p.features?.internal || 0,
                predictedGpa: p.predictedFinalGPA
            }));

            // Call Python ML service to cluster
            const response = await axios.post(`${ML_SERVICE_URL}/cluster`, clusterPayload);
            const clusteredStudents = response.data.clustered_students || [];

            // Group students by their returned clusterGroup
            const groupedByCluster = {};
            clusteredStudents.forEach(cs => {
                const group = cs.clusterGroup;
                if (!groupedByCluster[group]) groupedByCluster[group] = [];
                // map back to original prediction object
                const orig = mentorStudents.find(ms => ms.studentId._id.toString() === cs.studentId);
                if (orig) groupedByCluster[group].push(orig);
            });

            // Create risk groups in DB mapping to the clusters
            const groups = [];
            let i = 0;
            for (const [clusterGroup, cluster] of Object.entries(groupedByCluster)) {
                if (cluster.length === 0) continue;

                // Get mentor info
                const mentor = await Student.findOne({ userId: mentorId }).populate('mentorId');

                const riskGroup = new RiskGroup({
                    groupName: `High Risk Cluster ${i + 1}`,
                    description: `Cluster of ${cluster.length} high-risk students needing immediate intervention`,
                    riskLevel: 'HIGH',
                    mentorId: mentor?.mentorId?._id || mentorId,
                    department: cluster[0]?.studentId?.branch || 'UNKNOWN',
                    semester,
                    clusterCenter: {
                        predictedGPA: cluster.reduce((sum, s) => sum + s.predictedFinalGPA, 0) / cluster.length,
                        attendancePercentage: cluster.reduce((sum, s) => sum + (s.features?.attendancePercentage || 0), 0) / cluster.length,
                        avgMarks: cluster.reduce((sum, s) => sum + (s.features?.previousSgpa || 0) * 10, 0) / cluster.length
                    },
                    interventionRequired: true,
                    interventionType: 'counseling',
                    studentCount: cluster.length
                });

                await riskGroup.save();

                // Add students to risk group
                for (const student of cluster) {
                    const member = new RiskGroupMember({
                        groupId: riskGroup._id,
                        studentId: student.studentId._id,
                        riskScore: Math.max(0, 100 - (student.predictedFinalGPA * 10)),
                        interventionStatus: 'pending'
                    });
                    await member.save();
                }

                groups.push({
                    groupId: riskGroup._id,
                    groupName: riskGroup.groupName,
                    studentCount: cluster.length,
                    students: cluster.map(s => ({
                        studentId: s.studentId._id,
                        name: s.studentId.userId.name,
                        jntuNo: s.studentId.jntuNo,
                        predictedGPA: s.predictedFinalGPA,
                        confidence: s.predictionConfidence
                    }))
                });
                i++;
            }

            return {
                success: true,
                groups,
                totalStudents: mentorStudents.length
            };

        } catch (error) {
            console.error('Error creating risk groups:', error.message);
            if (error.response && error.response.status === 503) {
                throw new Error('Cluster model is not trained. Please train the model first.');
            }
            throw new Error(`Failed to create risk groups: ${error.message}`);
        }
    }

    // Get risk groups for mentor
    async getRiskGroupsForMentor(mentorId, semester) {
        try {
            const riskGroups = await RiskGroup.find({
                mentorId,
                semester,
                isActive: true
            })
                .populate({
                    path: 'members',
                    match: { isActive: true },
                    populate: {
                        path: 'studentId',
                        populate: { path: 'userId', select: 'name email' }
                    }
                });

            const groupsWithMembers = await Promise.all(
                riskGroups.map(async (group) => {
                    const members = await RiskGroupMember.find({
                        groupId: group._id,
                        isActive: true
                    })
                        .populate('studentId')
                        .populate({
                            path: 'studentId',
                            populate: { path: 'userId', select: 'name email jntuNo' }
                        });

                    return {
                        ...group.toObject(),
                        members: members.map(m => ({
                            studentId: m.studentId._id,
                            name: m.studentId.userId.name,
                            jntuNo: m.studentId.jntuNo,
                            riskScore: m.riskScore,
                            interventionStatus: m.interventionStatus,
                            assignedDate: m.assignedDate,
                            notes: m.notes
                        }))
                    };
                })
            );

            return groupsWithMembers;

        } catch (error) {
            console.error('Error getting risk groups for mentor:', error);
            throw error;
        }
    }
}

module.exports = new MLService();
