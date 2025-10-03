import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import * as api from '../api';
import { 
  EnvelopeIcon, 
  CheckCircleIcon,
  ArrowPathIcon
} from '@heroicons/react/24/outline';

const EmailVerification = () => {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // Get email from navigation state
    if (location.state?.email) {
      setEmail(location.state.email);
    }
  }, [location.state]);

  const handleResendVerification = async () => {
    if (!email) {
      toast.error('Please enter your email address');
      return;
    }

    setLoading(true);
    try {
      await api.resendVerificationEmail({ email });
      toast.success('Verification email sent! Please check your inbox.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to send verification email');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto h-16 w-16 bg-gradient-to-br from-green-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
            <EnvelopeIcon className="h-8 w-8 text-white" />
          </div>
          <h2 className="mt-6 text-3xl font-bold text-gray-900">
            Verify your email
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            We've sent a verification link to your email address
          </p>
        </div>

        {/* Content */}
        <div className="bg-white rounded-2xl shadow-xl p-8 space-y-6">
          <div className="text-center space-y-4">
            <CheckCircleIcon className="mx-auto h-12 w-12 text-green-500" />
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Check your inbox
              </h3>
              <p className="text-sm text-gray-600 mb-4">
                We've sent a verification email to:
              </p>
              <div className="bg-gray-50 rounded-lg p-3 mb-4">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-transparent text-center text-sm font-medium text-gray-900 border-none outline-none"
                  placeholder="Enter your email address"
                />
              </div>
              <p className="text-xs text-gray-500">
                Click on the verification link in the email to activate your account.
                The link will expire in 60 minutes.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <button
              onClick={handleResendVerification}
              disabled={loading || !email}
              className="w-full flex justify-center items-center py-3 px-4 border border-transparent text-sm font-medium rounded-xl text-white bg-gradient-to-r from-green-500 to-blue-600 hover:from-green-600 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              {loading ? (
                <div className="flex items-center">
                  <ArrowPathIcon className="animate-spin h-4 w-4 mr-2" />
                  Sending...
                </div>
              ) : (
                <div className="flex items-center">
                  <EnvelopeIcon className="h-4 w-4 mr-2" />
                  Resend verification email
                </div>
              )}
            </button>

            <div className="text-center">
              <Link
                to="/login"
                className="text-sm text-gray-600 hover:text-gray-500 transition-colors"
              >
                Back to login
              </Link>
            </div>
          </div>
        </div>

        {/* Help */}
        <div className="bg-blue-50 rounded-xl p-4">
          <h4 className="text-sm font-medium text-blue-900 mb-2">
            Didn't receive the email?
          </h4>
          <ul className="text-xs text-blue-800 space-y-1">
            <li>• Check your spam or junk folder</li>
            <li>• Make sure you entered the correct email address</li>
            <li>• Wait a few minutes for the email to arrive</li>
            <li>• Click "Resend verification email" if needed</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default EmailVerification;