import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  AlertTriangle,
  Shield,
  FileCode,
  Lock,
  ShieldAlert,
  CheckCircle,
  Info,
  ChevronDown,
  ChevronRight,
  Calendar,
  Clock,
  Package,
  Tag,
  Hash,
  Activity,
  Radio,
  Server,
  Share2,
} from "lucide-react";

interface Finding {
  title: string;
  description: string;
  severity: string;
  location: string;
}

interface Permission {
  permission: string;
  status: string;
}

interface SDKInfo {
  min_sdk: string;
  target_sdk: string;
}

interface PluginResults {
  malware_scan: {
    total_engines: number;
    detections: number;
  };
  code_analysis: {
    dangerous_apis: Array<{
      api: string;
      file: string;
      line: number;
    }>;
  };
}

interface ScanReport {
  scan_type: string;
  scan_date: string;
  app_name: string;
  package_name: string;
  version_name: string;
  version_code: string;
  analysis_time: string;
  file_name: string;
  file_type: string;
  md5: string;
  sha1: string;
  sha256: string;
  overall_status: string;
  security_score: number;
  permissions: Permission[];
  activities: string[];
  services: string[];
  receivers: string[];
  providers: string[];
  sdk_info: SDKInfo;
  analysis_findings: Finding[];
  plugin_results: PluginResults;
}

// Mock data for a scan report based on MobSF JSON structure
const scanReport: ScanReport = {
  scan_type: "android",
  scan_date: "2023-04-07 10:15:32",
  app_name: "Shopping App",
  package_name: "com.example.shopping",
  version_name: "1.2.3",
  version_code: "10",
  analysis_time: "12.345",
  file_name: "shopping-app-v1.2.3.apk",
  file_type: "APK",
  md5: "4f1a8acb7be3a8e5a31ada45ce0cc482",
  sha1: "e7c788d90c13964e9c65d5127bb3af28fbe89f93",
  sha256: "4042373641fdd608df7e3bf6cd7b2540fe60bd9a5f071a1b50e8b76836888495",
  overall_status: "ANALYZED",
  security_score: 65,
  permissions: [
    {
      permission: "android.permission.INTERNET",
      status: "normal",
    },
    {
      permission: "android.permission.ACCESS_FINE_LOCATION",
      status: "dangerous",
    },
    {
      permission: "android.permission.ACCESS_COARSE_LOCATION",
      status: "dangerous",
    },
    {
      permission: "android.permission.READ_EXTERNAL_STORAGE",
      status: "dangerous",
    },
    {
      permission: "android.permission.WRITE_EXTERNAL_STORAGE",
      status: "dangerous",
    },
    {
      permission: "android.permission.CAMERA",
      status: "dangerous",
    },
    {
      permission: "android.permission.READ_CONTACTS",
      status: "dangerous",
    },
  ],
  activities: [
    "com.example.shopping.MainActivity",
    "com.example.shopping.LoginActivity",
    "com.example.shopping.ProductListActivity",
    "com.example.shopping.ProductDetailActivity",
    "com.example.shopping.CartActivity",
    "com.example.shopping.CheckoutActivity",
    "com.example.shopping.PaymentActivity",
    "com.example.shopping.SettingsActivity",
  ],
  services: [
    "com.example.shopping.services.NotificationService",
    "com.example.shopping.services.LocationService",
    "com.example.shopping.services.PaymentProcessingService",
  ],
  receivers: [
    "com.example.shopping.receivers.NetworkChangeReceiver",
    "com.example.shopping.receivers.PushNotificationReceiver",
  ],
  providers: ["com.example.shopping.providers.ProductProvider", "com.example.shopping.providers.UserDataProvider"],
  sdk_info: {
    min_sdk: "21",
    target_sdk: "30",
  },
  analysis_findings: [
    {
      title: "Insecure Data Storage",
      description: "Application stores sensitive data in shared preferences without encryption",
      severity: "high",
      location: "com.example.shopping.utils.PreferenceManager",
    },
    {
      title: "Weak Cryptography",
      description: "Application uses outdated cryptographic algorithms (MD5)",
      severity: "high",
      location: "com.example.shopping.utils.CryptoHelper",
    },
    {
      title: "Insecure Network Communication",
      description: "Application communicates with server over HTTP instead of HTTPS",
      severity: "high",
      location: "com.example.shopping.api.ApiClient",
    },
    {
      title: "Excessive Permissions",
      description: "Application requests unnecessary permissions (READ_CONTACTS)",
      severity: "medium",
      location: "AndroidManifest.xml",
    },
    {
      title: "Exported Components",
      description: "Activity is exported without proper protection",
      severity: "medium",
      location: "AndroidManifest.xml (PaymentActivity)",
    },
    {
      title: "Hardcoded Credentials",
      description: "API key is hardcoded in the application code",
      severity: "high",
      location: "com.example.shopping.constants.AppConstants",
    },
    {
      title: "SQL Injection",
      description: "Raw SQL queries with user input without proper sanitization",
      severity: "high",
      location: "com.example.shopping.db.DatabaseHelper",
    },
    {
      title: "WebView JavaScript Enabled",
      description: "WebView has JavaScript enabled and allows file access",
      severity: "medium",
      location: "com.example.shopping.ui.WebViewActivity",
    },
    {
      title: "Lack of Certificate Pinning",
      description: "Application does not implement SSL certificate pinning",
      severity: "medium",
      location: "com.example.shopping.api.ApiClient",
    },
    {
      title: "Debug Mode Enabled",
      description: "Application is debuggable in release build",
      severity: "medium",
      location: "AndroidManifest.xml",
    },
    {
      title: "Insecure Random Number Generation",
      description: "Using java.util.Random instead of SecureRandom",
      severity: "low",
      location: "com.example.shopping.utils.TokenGenerator",
    },
    {
      title: "Outdated Target SDK",
      description: "Application targets outdated Android SDK version",
      severity: "low",
      location: "build.gradle",
    },
  ],
  plugin_results: {
    malware_scan: {
      total_engines: 5,
      detections: 0,
    },
    code_analysis: {
      dangerous_apis: [
        {
          api: "setAllowFileAccess",
          file: "WebViewConfig.java",
          line: 42,
        },
        {
          api: "setJavaScriptEnabled",
          file: "WebViewConfig.java",
          line: 43,
        },
      ],
    },
  },
};

interface ScanReportProps {
  id: string;
}

const ScanReport: React.FC<ScanReportProps> = ({ id }) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [expandedFinding, setExpandedFinding] = useState<string | null>(null);
  const navigate = useNavigate();

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "high":
        return "bg-red-100 text-red-800 border-red-200";
      case "medium":
        return "bg-orange-100 text-orange-800 border-orange-200";
      case "low":
        return "bg-green-100 text-green-800 border-green-200";
      case "normal":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "dangerous":
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getSecurityScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-orange-500";
    return "text-red-600";
  };

  const getSecurityScoreBackground = (score: number) => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-orange-500";
    return "bg-red-500";
  };

  const toggleFinding = (id: string) => {
    if (expandedFinding === id) {
      setExpandedFinding(null);
    } else {
      setExpandedFinding(id);
    }
  };

  // Count findings by severity
  const findingCounts = {
    high: scanReport.analysis_findings.filter((f) => f.severity === "high").length,
    medium: scanReport.analysis_findings.filter((f) => f.severity === "medium").length,
    low: scanReport.analysis_findings.filter((f) => f.severity === "low").length,
  };

  // Count permissions by status
  const permissionCounts = {
    dangerous: scanReport.permissions.filter((p) => p.status === "dangerous").length,
    normal: scanReport.permissions.filter((p) => p.status === "normal").length,
  };

  useEffect(() => {
    // Add this to check API connection for scan results
    fetch(`${process.env.REACT_APP_API_URL}/apk-manifest-findings`)
      .then(res => console.log('API Status:', res.status))
      .catch(err => console.error('API Error:', err));
      
    const fetchReport = async () => {
      try {
        const response = await fetch(`${process.env.REACT_APP_API_URL}/apk-manifest-findings`);
        console.log('Scan Results Response:', response.status);
      } catch (err) {
        console.error('Scan Results Error:', err);
      }
    };
    fetchReport();
  }, []);

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <div className="container mx-auto py-8 px-4">
        <button
          onClick={() => navigate("/history")}
          className="mb-6 flex items-center gap-2 text-sm hover:bg-gray-100 px-3 py-2 rounded-md"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Scan History
        </button>

        {/* App Info Header */}
        <motion.div
          className="mb-8"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{scanReport.app_name}</h1>
              <div className="flex items-center gap-2 text-gray-500 text-sm mt-1">
                <Package className="h-4 w-4" />
                <span>{scanReport.package_name}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="bg-blue-50 border border-blue-200 text-blue-700 rounded-full px-3 py-1 text-sm flex items-center gap-1">
                <Tag className="h-3.5 w-3.5" />v{scanReport.version_name}
              </span>
              <span className="bg-blue-50 border border-blue-200 text-blue-700 rounded-full px-3 py-1 text-sm flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDate(scanReport.scan_date)}
              </span>
              <span className="bg-blue-50 border border-blue-200 text-blue-700 rounded-full px-3 py-1 text-sm flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {Number.parseFloat(scanReport.analysis_time).toFixed(1)}s
              </span>
            </div>
          </div>

          {/* Security Score */}
          <div className="bg-white rounded-lg border p-4 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-medium text-gray-900 mb-1">Security Score</h2>
                <div className="flex items-center gap-2">
                  <div className={`text-3xl font-bold ${getSecurityScoreColor(scanReport.security_score)}`}>
                    {scanReport.security_score}/100
                  </div>
                  {scanReport.security_score >= 80 ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : scanReport.security_score >= 60 ? (
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-red-600" />
                  )}
                </div>
              </div>

              <div className="w-full md:w-2/3">
                <div className="flex justify-between text-xs mb-1">
                  <span>Poor</span>
                  <span>Average</span>
                  <span>Good</span>
                </div>
                <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${getSecurityScoreBackground(scanReport.security_score)}`}
                    style={{ width: `${scanReport.security_score}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Main Content Tabs */}
        <div className="w-full">
          <div className="grid w-full md:w-auto grid-cols-4 mb-6">
            <button
              onClick={() => setActiveTab("overview")}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg ${
                activeTab === "overview" ? "bg-white border-t border-l border-r" : "bg-gray-100"
              }`}
            >
              <Shield className="h-4 w-4" />
              <span className="hidden sm:inline">Overview</span>
            </button>
            <button
              onClick={() => setActiveTab("findings")}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg ${
                activeTab === "findings" ? "bg-white border-t border-l border-r" : "bg-gray-100"
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              <span className="hidden sm:inline">Findings</span>
            </button>
            <button
              onClick={() => setActiveTab("permissions")}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg ${
                activeTab === "permissions" ? "bg-white border-t border-l border-r" : "bg-gray-100"
              }`}
            >
              <Lock className="h-4 w-4" />
              <span className="hidden sm:inline">Permissions</span>
            </button>
            <button
              onClick={() => setActiveTab("components")}
              className={`flex items-center gap-2 px-4 py-2 rounded-t-lg ${
                activeTab === "components" ? "bg-white border-t border-l border-r" : "bg-gray-100"
              }`}
            >
              <FileCode className="h-4 w-4" />
              <span className="hidden sm:inline">Components</span>
            </button>
          </div>

          {/* Overview Tab */}
          {activeTab === "overview" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="space-y-6"
            >
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border rounded-lg shadow-sm">
                  <div className="p-4">
                    <h3 className="text-lg font-medium flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-red-500" />
                      Security Findings
                    </h3>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="bg-red-100 text-red-800 border border-red-200 rounded-full px-3 py-1">
                            {findingCounts.high} High
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="bg-orange-100 text-orange-800 border border-orange-200 rounded-full px-3 py-1">
                            {findingCounts.medium} Medium
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="bg-green-100 text-green-800 border border-green-200 rounded-full px-3 py-1">
                            {findingCounts.low} Low
                          </span>
                        </div>
                      </div>
                      <div className="text-3xl font-bold text-gray-700">{scanReport.analysis_findings.length}</div>
                    </div>
                  </div>
                </div>

                {/* Similar structure for other cards */}
                {/* ... */}
              </div>
            </motion.div>
          )}

          {/* Other tabs content */}
          {/* ... */}
        </div>
      </div>
    </div>
  );
};

export default ScanReport; 