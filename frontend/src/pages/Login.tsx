import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { GraduationCap, Eye, EyeOff, ArrowRight } from "lucide-react";
import { authApi } from "@/lib/api";

type Role = "admin" | "mentor" | "student";

const roleConfig = {
  admin: { label: "Admin", email: "admin@example.com", password: "Admin@123", path: "/admin", color: "from-red-500 to-rose-600", badge: "System Administrator" },
  mentor: { label: "Mentor", email: "ramesh.kumar@example.com", password: "Mentor@123", path: "/mentor", color: "from-primary to-primary-glow", badge: "Faculty Mentor" },
  student: { label: "Student", email: "rahul.kumar@example.com", password: "Student@123", path: "/student", color: "from-blue-500 to-blue-600", badge: "Enrolled Student" },
};

export default function Login() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<Role>("student");
  const [email, setEmail] = useState(roleConfig.student.email);
  const [password, setPassword] = useState("Student@123");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRoleSelect = (role: Role) => {
    setSelectedRole(role);
    setEmail(roleConfig[role].email);
    setPassword(roleConfig[role].password);
    setError("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    setLoading(true);
    setError("");

    try {
      const response = await authApi.login({
        email: email.trim(),
        password
      });

      // Save token
      localStorage.setItem('token', response.token);
      localStorage.setItem('user', JSON.stringify(response.user));

      // Route based on user role returned by server
      const userRole = response.user.role;
      if (userRole === 'admin') navigate('/admin');
      else if (userRole === 'mentor') navigate('/mentor');
      else if (userRole === 'student') navigate('/student');
      else {
        setError("Invalid user role");
      }
    } catch (err: any) {
      console.error("Login failed:", err);
      setError(err.message || "Failed to login. Please check your credentials.");
    } finally {
      setLoading(false);
    }
  };

  const cfg = roleConfig[selectedRole];

  return (
    <div className="min-h-screen flex">
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-sidebar p-10 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-primary/10" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-blue-500/10" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-primary/5" />
        </div>

        <div className="relative">
          <div className="flex items-center gap-3 mb-12">
            <div className="w-10 h-10 rounded-xl stat-card-teal flex items-center justify-center">
              <GraduationCap size={20} className="text-white" />
            </div>
            <div>
              <p className="text-white font-bold text-lg">MentorHub</p>
              <p className="text-sidebar-foreground text-xs">Online Mentoring System</p>
            </div>
          </div>

          <h2 className="text-white text-3xl font-bold leading-tight mb-4">
            Empowering Learning<br />Through Mentorship
          </h2>
          <p className="text-sidebar-foreground text-sm leading-relaxed max-w-xs">
            Connect students with expert mentors, track progress, share resources, and collaborate in real-time.
          </p>
        </div>

        <div className="relative space-y-3">
          {[
            { icon: "💬", label: "Real-time Chat & Video Calls" },
            { icon: "📊", label: "Performance Analytics & Insights" },
            { icon: "📅", label: "Attendance Monitoring" },
            { icon: "📁", label: "Resource Sharing Platform" },
          ].map((f) => (
            <div key={f.label} className="flex items-center gap-3 text-sidebar-foreground">
              <span className="text-lg">{f.icon}</span>
              <span className="text-sm">{f.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-2 mb-8">
            <div className="w-8 h-8 rounded-lg stat-card-teal flex items-center justify-center">
              <GraduationCap size={16} className="text-white" />
            </div>
            <span className="font-bold text-lg">MentorHub</span>
          </div>

          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground mb-1">Welcome back</h1>
            <p className="text-muted-foreground text-sm">Sign in to your account to continue</p>
          </div>

          {/* Role selector */}
          <div className="flex gap-2 mb-6 p-1 bg-muted rounded-xl">
            {(Object.keys(roleConfig) as Role[]).map((role) => (
              <button
                key={role}
                onClick={() => handleRoleSelect(role)}
                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200 capitalize ${selectedRole === role
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {role}
              </button>
            ))}
          </div>

          {/* Role badge */}
          <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r ${cfg.color} mb-6`}>
            <span className="text-white text-xs font-medium">{cfg.badge}</span>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Email address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-input bg-card text-foreground text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                placeholder="Enter your email"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-input bg-card text-foreground text-sm outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all pr-12"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>
            )}

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="rounded border-input" />
                <span className="text-muted-foreground">Remember me</span>
              </label>
              <button type="button" className="text-primary hover:underline">Forgot password?</button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 px-4 rounded-lg bg-gradient-to-r ${cfg.color} text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all hover:opacity-90 hover:shadow-teal disabled:opacity-60`}
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>Sign in as {cfg.label} <ArrowRight size={16} /></>
              )}
            </button>
          </form>

          <p className="text-center text-xs text-muted-foreground mt-6">
            Demo: Click a role above to auto-fill credentials
          </p>
        </div>
      </div>
    </div>
  );
}
