import React, { useEffect, useState } from 'react';
import {
  X,
  Eye,
  EyeOff,
  Phone,
  Lock,
  User,
  AtSign,
  KeyRound,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { AuthModalMode, UserProfile } from '../types';
import { api } from '../lib/api';
import { AppyLogo } from './AppyLogo';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [mobile, setMobile] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot Password OTP flow state
  const [forgotStep, setForgotStep] = useState<'mobile' | 'otp' | 'reset'>('mobile');
  const [otpInput, setOtpInput] = useState('');
  const [demoOtpCode, setDemoOtpCode] = useState('');
  const [revealDemoOtp, setRevealDemoOtp] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [maskedTarget, setMaskedTarget] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError('');
      setInfo('');
      setForgotStep('mobile');
      setRevealDemoOtp(false);
      setOtpInput('');
      setDemoOtpCode('');
      setResetToken('');
    }
  }, [isOpen, initialMode]);

  const hasMinLen = password.length >= 6;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError('');
    setInfo('');
    setShowPassword(false);
    if (next === 'forgot') {
      setForgotStep('mobile');
      setOtpInput('');
      setDemoOtpCode('');
      setRevealDemoOtp(false);
    }
  };

  const handleQuickFillSignup = () => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    setMobile(`0171200${rand}`);
    setDisplayName(`অ্যাপী ক্রিয়েটর ${rand}`);
    setUsername(`apy_user_${rand}`);
    setPassword(`APY${rand}`);
    setError('');
    setInfo('Test registration details filled! Click Sign Up to create your account.');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ mobile, password });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!hasMinLen || !hasLetter || !hasNumber) {
      setError('Password must be 6+ characters and include both letters and numbers.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({ mobile, username, displayName, password });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await api.forgotPassword(mobile);
      setMaskedTarget(res.mobileMasked);
      setDemoOtpCode(res.demoOtp);
      setRevealDemoOtp(false);
      setForgotStep('otp');
      setInfo(`6-digit OTP sent to ${res.mobileMasked}. Use the Demo OTP button below to test instantly.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.verifyOtp(mobile, otpInput);
      setResetToken(res.resetToken);
      setPassword('');
      setConfirmPassword('');
      setForgotStep('reset');
      setInfo('OTP verified! Set your new password below.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!hasMinLen || !hasLetter || !hasNumber) {
      setError('New password must be 6+ characters with letters and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.resetPassword(mobile, resetToken, password);
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-[430px] max-h-[92vh] overflow-y-auto rounded-3xl bg-[#12121A] border border-white/10 shadow-[0_28px_90px_rgba(0,0,0,0.75)] p-6 sm:p-7"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication dialog"
              className="absolute top-4 right-4 min-w-[40px] min-h-[40px] rounded-full hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Branded Header */}
            <div className="flex flex-col items-center text-center mb-6">
              <AppyLogo variant="header" />
              <p className="text-sm text-zinc-400 mt-2.5">
                {mode === 'login' && 'লগইন করুন · Sign in with your mobile number'}
                {mode === 'signup' && 'নতুন অ্যাকাউন্ট তৈরি করুন · Join the অ্যাপী community'}
                {mode === 'forgot' && 'পাসওয়ার্ড রিসেট · Recover your account via OTP'}
              </p>
            </div>

            {/* Mode Switcher Tabs (Login / Sign Up) */}
            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#09090D] border border-white/8 mb-5">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-[#1D1D2B] text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  লগইন · Login
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`h-10 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-[#1D1D2B] text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  সাইন আপ · Sign Up
                </button>
              </div>
            )}

            {/* Status Alerts */}
            {error && (
              <div
                role="alert"
                className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#FF2D6B]/12 border border-[#FF2D6B]/30 text-xs text-[#FF85A6] leading-relaxed"
              >
                {error}
              </div>
            )}
            {info && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#00F0FF]/10 border border-[#00F0FF]/25 text-xs text-[#9CF8FF] leading-relaxed">
                {info}
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    মোবাইল নম্বর · Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-zinc-300">
                      পাসওয়ার্ড · Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-[#00F0FF] hover:underline"
                    >
                      পাসওয়ার্ড ভুলে গেছেন?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] disabled:opacity-50 text-white font-semibold text-sm transition-colors shadow-lg shadow-[#FF2D6B]/25"
                >
                  {loading ? 'Signing in...' : 'লগইন করুন · Sign In'}
                </button>

                <p className="text-center text-xs text-zinc-400 pt-1">
                  New to অ্যাপী?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    className="text-[#00F0FF] font-semibold hover:underline"
                  >
                    Create an account
                  </button>
                </p>
              </form>
            )}

            {/* SIGN UP FORM */}
            {mode === 'signup' && (
              <form onSubmit={handleSignup} className="space-y-3.5">
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={handleQuickFillSignup}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00F0FF] hover:text-white transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Quick-fill test account
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    মোবাইল নম্বর · Mobile Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      নাম · Display Name
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="আপনার নাম"
                        className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      ইউজারনেম · Username
                    </label>
                    <div className="relative">
                      <AtSign className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, ''))}
                        placeholder="yourname"
                        className="w-full h-11 pl-10 pr-3 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    পাসওয়ার্ড · Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Clean inline validation indicators */}
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                    <span className={hasMinLen ? 'text-emerald-400' : 'text-zinc-500'}>
                      {hasMinLen ? '✓' : '○'} 6+ characters
                    </span>
                    <span className={hasLetter ? 'text-emerald-400' : 'text-zinc-500'}>
                      {hasLetter ? '✓' : '○'} Letter (A–Z)
                    </span>
                    <span className={hasNumber ? 'text-emerald-400' : 'text-zinc-500'}>
                      {hasNumber ? '✓' : '○'} Number (0–9)
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] disabled:opacity-50 text-white font-semibold text-sm transition-colors shadow-lg shadow-[#FF2D6B]/25 mt-1"
                >
                  {loading ? 'Creating account...' : 'অ্যাকাউন্ট তৈরি করুন · Sign Up'}
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD FLOW */}
            {mode === 'forgot' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Login
                </button>

                {/* Step 1: Enter Mobile */}
                {forgotStep === 'mobile' && (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        রেজিস্টার্ড মোবাইল নম্বর · Registered Mobile Number
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          required
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value)}
                          placeholder="Enter your registered number"
                          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] disabled:opacity-50 text-white font-semibold text-sm transition-colors"
                    >
                      {loading ? 'Sending OTP...' : 'OTP পাঠান · Send Verification Code'}
                    </button>
                  </form>
                )}

                {/* Step 2: Verify OTP with Interactive Demo OTP Option */}
                {forgotStep === 'otp' && (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        ৬ সংখ্যার ওটিপি কোড · 6-Digit OTP ({maskedTarget})
                      </label>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#1A1A25] border border-white/10 text-lg tracking-[0.35em] font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#00F0FF]/60"
                        />
                      </div>
                    </div>

                    {/* Interactive Demo / Test OTP Helper */}
                    {demoOtpCode && (
                      <div className="p-3.5 rounded-xl bg-[#09090D] border border-white/10 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-zinc-400">Preview Demo OTP</span>
                          {revealDemoOtp ? (
                            <span className="font-mono text-sm font-bold text-[#00F0FF] tracking-widest">
                              {demoOtpCode}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setRevealDemoOtp(true)}
                              className="text-xs font-semibold text-[#00F0FF] hover:underline"
                            >
                              Show Test OTP
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setRevealDemoOtp(true);
                            setOtpInput(demoOtpCode);
                          }}
                          className="w-full h-9 rounded-lg bg-[#1A1A25] hover:bg-[#232333] text-xs font-semibold text-zinc-200 transition-colors"
                        >
                          Auto-fill Demo OTP ({revealDemoOtp ? demoOtpCode : '••••••'})
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading || otpInput.length !== 6}
                      className="w-full h-12 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] disabled:opacity-50 text-white font-semibold text-sm transition-colors"
                    >
                      {loading ? 'Verifying...' : 'যাচাই করুন · Verify OTP'}
                    </button>
                  </form>
                )}

                {/* Step 3: Set New Password */}
                {forgotStep === 'reset' && (
                  <form onSubmit={handleResetPassword} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        নতুন পাসওয়ার্ড · New Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min 6 chars (letters + numbers)"
                          className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                        পাসওয়ার্ড নিশ্চিত করুন · Confirm New Password
                      </label>
                      <div className="relative">
                        <CheckCircle2 className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter new password"
                          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#1A1A25] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00F0FF]/60"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 rounded-xl bg-[#FF2D6B] hover:bg-[#ff185e] disabled:opacity-50 text-white font-semibold text-sm transition-colors"
                    >
                      {loading ? 'Updating password...' : 'পাসওয়ার্ড সেট করুন · Save & Sign In'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
