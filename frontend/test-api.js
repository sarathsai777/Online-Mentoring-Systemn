// Test API calls
const adminApi = {
  getStudents: () => fetch('http://localhost:5000/users/students', {
    headers: {
      'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5OWYyYjg4MjUwNjE5NDZlMGJiMjU1OCIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc3MjA1MDcyOCwiZXhwIjoxNzcyMTM3MTI4fQ.mq8weMRZzQkTLmf8kBC7qeWhc2WPL63QQjcZmpY1PFQ',
      'Content-Type': 'application/json'
    }
  }).then(res => res.json()),
  getMentors: () => fetch('http://localhost:5000/users/mentors', {
    headers: {
      'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5OWYyYjg4MjUwNjE5NDZlMGJiMjU1OCIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc3MjA1MDcyOCwiZXhwIjoxNzcyMTM3MTI4fQ.mq8weMRZzQkTLmf8kBC7qeWhc2WPL63QQjcZmpY1PFQ',
      'Content-Type': 'application/json'
    }
  }).then(res => res.json())
};

// Test the API
async function testAPI() {
  try {
    console.log('Testing API calls...');
    const [studentsData, mentorsData] = await Promise.all([
      adminApi.getStudents(),
      adminApi.getMentors()
    ]);
    
    console.log('Students response:', studentsData);
    console.log('Mentors response:', mentorsData);
    
    console.log('Students count:', studentsData.students?.length || 0);
    console.log('Mentors count:', mentorsData.mentors?.length || 0);
    
  } catch (error) {
    console.error('API test failed:', error);
  }
}

testAPI();
