<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Auth\Events\Registered;
use Illuminate\Auth\Events\Verified;
use Carbon\Carbon;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|min:8|confirmed',
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
        ]);

        // Try to send email verification, but don't fail registration if email fails
        try {
            event(new Registered($user));
            $emailSent = true;
            $message = 'Registration successful! Please check your email to verify your account.';
        } catch (\Exception $e) {
            \Log::error('Email verification failed during registration', [
                'error' => $e->getMessage(),
                'user_id' => $user->id
            ]);
            
            // In development, auto-verify email if SMTP fails
            if (config('app.env') === 'local') {
                $user->email_verified_at = now();
                $user->save();
                $emailSent = false;
                $message = 'Registration successful! Email verification was skipped in development mode.';
            } else {
                $emailSent = false;
                $message = 'Registration successful! However, we could not send the verification email. Please contact support.';
            }
        }

        return response()->json([
            'message' => $message,
            'user' => $user->only(['id', 'name', 'email', 'email_verified_at']),
            'email_verification_required' => !$user->hasVerifiedEmail(),
            'email_sent' => $emailSent
        ], 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate([
            'email' => 'required|email',
            'password' => 'required'
        ]);

        $user = User::where('email', $data['email'])->first();
        
        if (!$user || !Hash::check($data['password'], $user->password)) {
            return response()->json([
                'message' => 'Invalid credentials'
            ], 401);
        }

        // Check if email is verified (skip in development if SMTP is not configured)
        if (!$user->hasVerifiedEmail() && config('app.env') !== 'local') {
            return response()->json([
                'message' => 'Please verify your email address before logging in.',
                'email_verification_required' => true
            ], 403);
        }

        $token = $user->createToken('api-token')->plainTextToken;
        
        return response()->json([
            'user' => $user->only(['id', 'name', 'email', 'role', 'email_verified_at']),
            'token' => $token,
            'message' => 'Login successful'
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();
        
        return response()->json([
            'message' => 'Logged out successfully'
        ]);
    }

    public function verifyEmail(Request $request, $id, $hash)
    {
        $user = User::findOrFail($id);

        if (!hash_equals(sha1($user->getEmailForVerification()), $hash)) {
            return response()->json([
                'message' => 'Invalid verification link'
            ], 400);
        }

        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Email already verified'
            ]);
        }

        if ($user->markEmailAsVerified()) {
            event(new Verified($user));
        }

        return response()->json([
            'message' => 'Email verified successfully'
        ]);
    }

    public function resendVerificationEmail(Request $request)
    {
        $request->validate([
            'email' => 'required|email|exists:users,email'
        ]);

        $user = User::where('email', $request->email)->first();

        if ($user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Email already verified'
            ]);
        }

        try {
            $user->sendEmailVerificationNotification();

            return response()->json([
                'message' => 'Verification email sent successfully'
            ]);
        } catch (\Exception $e) {
            \Log::error('Resend verification email failed', [
                'error' => $e->getMessage(),
                'user_id' => $user->id
            ]);

            if (config('app.env') === 'local') {
                // Auto-verify in development if SMTP fails
                $user->email_verified_at = now();
                $user->save();

                return response()->json([
                    'message' => 'Email verification skipped in development mode. Your email is now verified.',
                    'debug' => 'SMTP error: ' . $e->getMessage()
                ]);
            }

            return response()->json([
                'message' => 'Unable to send verification email. Please try again later.'
            ], 500);
        }
    }

    public function forgotPassword(Request $request)
    {
        $request->validate([
            'email' => 'required|email|exists:users,email'
        ]);

        try {
            $status = Password::sendResetLink(
                $request->only('email')
            );

            if ($status === Password::RESET_LINK_SENT) {
                return response()->json([
                    'message' => 'Password reset link sent to your email'
                ]);
            }

            return response()->json([
                'message' => 'Unable to send reset link'
            ], 500);
        } catch (\Exception $e) {
            \Log::error('Password reset email failed', [
                'error' => $e->getMessage(),
                'email' => $request->email
            ]);

            if (config('app.env') === 'local') {
                return response()->json([
                    'message' => 'Password reset email failed in development. Please check your SMTP configuration.',
                    'debug' => 'SMTP configuration error: ' . $e->getMessage()
                ], 500);
            }

            return response()->json([
                'message' => 'Unable to send reset link. Please try again later.'
            ], 500);
        }
    }

    public function resetPassword(Request $request)
    {
        $request->validate([
            'token' => 'required',
            'email' => 'required|email',
            'password' => 'required|min:8|confirmed',
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function ($user, $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();
            }
        );

        if ($status === Password::PASSWORD_RESET) {
            return response()->json([
                'message' => 'Password reset successfully'
            ]);
        }

        return response()->json([
            'message' => 'Invalid reset token'
        ], 400);
    }

    public function user(Request $request)
    {
        return response()->json([
            'user' => $request->user()->only(['id', 'name', 'email', 'role', 'email_verified_at'])
        ]);
    }
}
