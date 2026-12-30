import {
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  BookOpen,
  Sparkles,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  CircleAlert,
  CircleCheck,
  X,
  FileText,
  ChartNoAxesCombined,
  CalendarDays,
  Code2,
  GraduationCap,
  TriangleAlert,
  BrainCircuit,
  User,
  UserPlus,
  Check,
} from "lucide-react";

import api from "../api/client";


/* =========================================
   PASSWORD CONFIGURATION
========================================= */

const MIN_PASSWORD_LENGTH = 12;

const MAX_PASSWORD_BYTES = 72;


/* =========================================
   NERDBOOK AI FEATURES
========================================= */

const features = [
  {
    icon: FileText,
    title: "AI-Powered Documents",
    description:
      "Turn your PDFs into summaries and practice quizzes.",
  },

  {
    icon: ChartNoAxesCombined,
    title: "Performance Analytics",
    description:
      "Track your progress and identify weak topics.",
  },

  {
    icon: CalendarDays,
    title: "Smart Study Planner",
    description:
      "Organize your study schedule around your goals.",
  },

  {
    icon: Code2,
    title: "C++ Dry Run Visualizer",
    description:
      "Understand code execution one step at a time.",
  },
];


/* =========================================
   PASSWORD BYTE COUNTER
========================================= */

function getPasswordBytes(password) {
  return new TextEncoder().encode(password).length;
}


/* =========================================
   PASSWORD STRENGTH ESTIMATE
========================================= */

function getPasswordStrength(password) {
  if (!password) {
    return {
      label: "",
      score: 0,
      color: "bg-slate-200",
      textColor: "text-slate-400",
    };
  }

  const length = Array.from(password).length;

  let score = 0;

  if (length >= 8) score++;

  if (length >= MIN_PASSWORD_LENGTH) score++;

  if (length >= 18) score++;

  if (
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password)
  ) {
    score++;
  }

  if (
    /\d/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  ) {
    score++;
  }

  if (
    length < MIN_PASSWORD_LENGTH ||
    !password.trim() ||
    new Set(password).size < 5
  ) {
    score = Math.min(score, 1);
  }

  if (score <= 1) {
    return {
      label: "Weak",
      score: 1,
      color: "bg-red-500",
      textColor: "text-red-600",
    };
  }

  if (score === 2) {
    return {
      label: "Fair",
      score: 2,
      color: "bg-orange-500",
      textColor: "text-orange-600",
    };
  }

  if (score === 3) {
    return {
      label: "Good",
      score: 3,
      color: "bg-blue-500",
      textColor: "text-blue-600",
    };
  }

  return {
    label: "Strong",
    score: 4,
    color: "bg-emerald-500",
    textColor: "text-emerald-600",
  };
}


/* =========================================
   NERDBOOK AI LOGO
========================================= */

function NerdBookLogo({ light = false }) {
  return (
    <div className="flex items-center gap-3">

      <div
        className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
          light
            ? "border border-white/25 bg-white/15"
            : "bg-linear-to-br from-blue-600 to-indigo-600 shadow-lg shadow-blue-200"
        }`}
      >

        <BookOpen
          size={26}
          strokeWidth={2}
          className="text-white"
        />

        <Sparkles
          size={15}
          strokeWidth={2.5}
          className={`absolute -right-1 -top-1 ${
            light
              ? "text-amber-200"
              : "text-amber-400"
          }`}
        />

      </div>

      <div className="flex items-center gap-1.5">

        <span
          className={`text-2xl font-bold tracking-tight ${
            light
              ? "text-white"
              : "text-slate-900"
          }`}
        >
          NerdBook
        </span>

        <span
          className={`text-2xl font-bold tracking-tight ${
            light
              ? "text-blue-200"
              : "text-blue-600"
          }`}
        >
          AI
        </span>

      </div>

    </div>
  );
}


/* =========================================
   LEFT BRANDING PANEL
========================================= */

function BrandingPanel() {
  return (
    <section className="relative hidden min-h-screen overflow-hidden bg-linear-to-br from-blue-600 via-blue-700 to-indigo-900 lg:flex lg:w-1/2 xl:w-[52%]">


      {/* Decorative Background */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >

        <div
          className="absolute inset-0 opacity-[0.055]"
          style={{
            backgroundImage: `
              linear-gradient(
                rgba(255,255,255,1) 1px,
                transparent 1px
              ),
              linear-gradient(
                90deg,
                rgba(255,255,255,1) 1px,
                transparent 1px
              )
            `,
            backgroundSize: "48px 48px",
          }}
        />

        <div className="absolute -right-36 -top-36 h-96 w-96 rounded-full border border-white/10" />

        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10" />

        <div className="absolute -bottom-44 -left-36 h-[480px] w-[480px] rounded-full border border-white/10" />

        <div className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full border border-white/10" />

        <div className="absolute right-0 top-1/3 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />

        <div className="absolute bottom-0 left-0 h-72 w-72 rounded-full bg-blue-400/20 blur-3xl" />

        <BrainCircuit
          size={230}
          strokeWidth={0.6}
          className="absolute -right-10 bottom-16 rotate-12 text-white/[0.045]"
        />

      </div>


      {/* Branding Content */}

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col justify-between px-10 py-10 xl:px-16 xl:py-12">

        <NerdBookLogo light />

        <div className="py-10">


          {/* AI Badge */}

          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-blue-50 backdrop-blur-sm">

            <Sparkles
              size={15}
              className="text-amber-200"
            />

            AI-Powered Learning Platform

          </div>


          {/* Headline */}

          <h1 className="text-4xl font-bold leading-[1.15] tracking-tight text-white xl:text-5xl 2xl:text-6xl">

            Study Smarter.

            <br />

            Learn Faster.

            <br />

            <span className="text-blue-200">
              Achieve More.
            </span>

          </h1>


          {/* Description */}

          <p className="mt-6 max-w-lg text-base leading-7 text-blue-100 xl:text-lg">

            Transform your study materials into
            personalized learning experiences
            with the power of AI.

          </p>


          {/* Features */}

          <div className="mt-10 space-y-5">

            {features.map((feature) => {
              const Icon = feature.icon;

              return (
                <div
                  key={feature.title}
                  className="group flex items-center gap-4"
                >

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-white backdrop-blur-sm transition-all duration-300 group-hover:-translate-y-0.5 group-hover:bg-white/20">

                    <Icon
                      size={23}
                      strokeWidth={1.8}
                    />

                  </div>

                  <div>

                    <h3 className="text-sm font-semibold text-white xl:text-base">
                      {feature.title}
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-blue-100 xl:text-sm">
                      {feature.description}
                    </p>

                  </div>

                </div>
              );
            })}

          </div>

        </div>


        {/* Footer */}

        <div className="flex items-center gap-2 border-t border-white/15 pt-6 text-sm text-blue-200">

          <GraduationCap size={19} />

          Built for students, powered by AI.

        </div>

      </div>

    </section>
  );
}


/* =========================================
   PASSWORD REQUIREMENT COMPONENT
========================================= */

function Requirement({
  fulfilled,
  text,
}) {
  return (
    <div
      className={`flex items-center gap-2 text-xs transition-colors ${
        fulfilled
          ? "text-emerald-600"
          : "text-slate-500"
      }`}
    >

      <div
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full transition-colors ${
          fulfilled
            ? "bg-emerald-100"
            : "bg-slate-200"
        }`}
      >

        {fulfilled && (
          <Check
            size={11}
            strokeWidth={3}
          />
        )}

      </div>

      <span>{text}</span>

    </div>
  );
}


/* =========================================
   REUSABLE AUTHENTICATION INPUT
========================================= */

function AuthInput({
  label,
  name,
  icon: Icon,
  type = "text",
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  disabled,
  error,
  inputRef,
  onKeyDown,
  onKeyUp,
  visible,
  onToggleVisibility,
  maxLength,
}) {
  const isPassword = type === "password";

  return (
    <div>

      <label
        htmlFor={name}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      <div className="group relative">

        <Icon
          size={19}
          strokeWidth={1.8}
          className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${
            error
              ? "text-red-400"
              : "text-slate-400 group-focus-within:text-blue-600"
          }`}
        />

        <input
          ref={inputRef}
          id={name}
          name={name}
          type={
            isPassword && visible
              ? "text"
              : type
          }
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize={
            name === "full_name"
              ? "words"
              : "none"
          }
          spellCheck={false}
          disabled={disabled}
          maxLength={maxLength}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${name}-error`
              : undefined
          }
          className={`w-full rounded-xl border bg-white py-3.5 pl-12 text-base text-slate-800 outline-none transition-all duration-200 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-70 sm:text-sm ${
            isPassword
              ? "pr-14"
              : "pr-4"
          } ${
            error
              ? "border-red-400 focus:border-red-500 focus:ring-4 focus:ring-red-50"
              : "border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
          }`}
        />


        {/* Show / Hide Password */}

        {isPassword && (
          <button
            type="button"
            disabled={disabled}
            aria-label={
              visible
                ? `Hide ${label}`
                : `Show ${label}`
            }
            aria-pressed={visible}
            onClick={onToggleVisibility}
            className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-50 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-500"
          >

            {visible ? (
              <EyeOff size={19} />
            ) : (
              <Eye size={19} />
            )}

          </button>
        )}

      </div>


      {/* Input Validation Error */}

      {error && (
        <p
          id={`${name}-error`}
          role="alert"
          className="mt-2 flex items-center gap-1.5 text-xs text-red-600"
        >

          <CircleAlert
            size={14}
            className="shrink-0"
          />

          {error}

        </p>
      )}

    </div>
  );
}


/* =========================================
   AUTHENTICATION ERROR HANDLER
========================================= */

function getAuthenticationError(error, isLogin) {
  const status = error.response?.status;

  const detail = error.response?.data?.detail;

  if (!error.response) {
    return (
      "Unable to connect to the server. " +
      "Please check your connection and try again."
    );
  }

  if (status === 401 && isLogin) {
    return "Incorrect email or password.";
  }

  if (status === 409 && !isLogin) {
    return (
      "An account with this email already exists. " +
      "Please sign in instead."
    );
  }

  if (status === 422) {
    if (Array.isArray(detail)) {
      const field = detail[0]?.loc?.at(-1);

      if (field === "email") {
        return "Please enter a valid email address.";
      }

      if (field === "full_name") {
        return "Please enter a valid full name.";
      }

      if (field === "confirm_password") {
        return "Please confirm your password.";
      }
    }

    return "Please check the information you entered.";
  }

  if (status === 429) {
    return "Too many attempts. Please try again later.";
  }

  if (status >= 500) {
    return (
      "The server is temporarily unavailable. " +
      "Please try again later."
    );
  }

  if (typeof detail === "string") {
    return detail;
  }

  return isLogin
    ? "Unable to sign in. Please try again."
    : "Unable to create your account. Please try again.";
}


/* =========================================
   MAIN LOGIN COMPONENT
========================================= */

export default function Login() {
  const navigate = useNavigate();

  const nameInput = useRef(null);

  const emailInput = useRef(null);

  const passwordInput = useRef(null);

  const confirmInput = useRef(null);


  /* =========================================
     AUTHENTICATION STATES
  ========================================= */

  const [isLogin, setIsLogin] =
    useState(true);

  const [fullName, setFullName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [nameError, setNameError] =
    useState("");

  const [emailError, setEmailError] =
    useState("");

  const [passwordError, setPasswordError] =
    useState("");

  const [confirmError, setConfirmError] =
    useState("");

  const [capsLock, setCapsLock] =
    useState(false);


  /* =========================================
     PASSWORD VALIDATION VALUES
  ========================================= */

  const passwordLength =
    Array.from(password).length;

  const passwordBytes =
    getPasswordBytes(password);

  const hasMinimumLength =
    passwordLength >= MIN_PASSWORD_LENGTH;

  const withinMaximumLength =
    passwordBytes > 0 &&
    passwordBytes <= MAX_PASSWORD_BYTES;

  const hasContent =
    Boolean(password.trim());

  const passwordsMatch =
    Boolean(confirmPassword) &&
    password === confirmPassword;

  const strength =
    getPasswordStrength(password);

  const validRegistrationPassword =
    hasMinimumLength &&
    withinMaximumLength &&
    hasContent &&
    passwordsMatch;


  /* =========================================
     SWITCH LOGIN / REGISTRATION
  ========================================= */

  const handleSwitchMode = () => {
    if (loading) return;

    const nextIsLogin = !isLogin;

    setIsLogin(nextIsLogin);

    setFullName("");

    setPassword("");

    setConfirmPassword("");

    setShowPassword(false);

    setShowConfirmPassword(false);

    setError("");

    setNameError("");

    setEmailError("");

    setPasswordError("");

    setConfirmError("");

    setCapsLock(false);

    requestAnimationFrame(() => {
      if (nextIsLogin) {
        emailInput.current?.focus({
          preventScroll: true,
        });
      } else {
        nameInput.current?.focus({
          preventScroll: true,
        });
      }

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    });
  };


  /* =========================================
     CAPS LOCK DETECTION
  ========================================= */

  const handleCapsLock = (event) => {
    if (
      typeof event.getModifierState === "function"
    ) {
      setCapsLock(
        event.getModifierState("CapsLock")
      );
    }
  };


  /* =========================================
     FULL NAME VALIDATION
  ========================================= */

  const validateFullName = () => {
    const name = fullName.trim();

    if (!name) {
      setNameError(
        "Please enter your full name."
      );

      return false;
    }

    if (Array.from(name).length < 2) {
      setNameError(
        "Full name must contain at least 2 characters."
      );

      return false;
    }

    if (Array.from(name).length > 100) {
      setNameError(
        "Full name cannot exceed 100 characters."
      );

      return false;
    }

    setNameError("");

    return true;
  };


  /* =========================================
     EMAIL VALIDATION
  ========================================= */

  const validateEmail = () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setEmailError(
        "Please enter your email address."
      );

      return false;
    }

    const emailPattern =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(trimmedEmail)) {
      setEmailError(
        "Please enter a valid email address."
      );

      return false;
    }

    setEmailError("");

    return true;
  };


  /* =========================================
     PASSWORD VALIDATION
  ========================================= */

  const validatePassword = () => {
    if (!password) {
      setPasswordError(
        "Please enter your password."
      );

      return false;
    }

    // Registration-only password rules

    if (!isLogin) {
      if (!hasMinimumLength) {
        setPasswordError(
          `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`
        );

        return false;
      }

      if (!withinMaximumLength) {
        setPasswordError(
          "Password cannot exceed 72 UTF-8 bytes."
        );

        return false;
      }

      if (!hasContent) {
        setPasswordError(
          "Password cannot contain only spaces."
        );

        return false;
      }
    }

    setPasswordError("");

    return true;
  };


  /* =========================================
     CONFIRM PASSWORD VALIDATION
  ========================================= */

  const validateConfirmPassword = () => {
    if (!confirmPassword) {
      setConfirmError(
        "Please confirm your password."
      );

      return false;
    }

    if (!passwordsMatch) {
      setConfirmError(
        "Passwords do not match."
      );

      return false;
    }

    setConfirmError("");

    return true;
  };


  /* =========================================
     LOGIN AND REGISTRATION
  ========================================= */

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");

    const validName = isLogin
      ? true
      : validateFullName();

    const validEmail = validateEmail();

    const validPassword = validatePassword();

    const validConfirmation = isLogin
      ? true
      : validateConfirmPassword();


    // Focus first invalid input

    if (!validName) {
      nameInput.current?.focus();

      return;
    }

    if (!validEmail) {
      emailInput.current?.focus();

      return;
    }

    if (!validPassword) {
      passwordInput.current?.focus();

      return;
    }

    if (!validConfirmation) {
      confirmInput.current?.focus();

      return;
    }

    if (!isLogin && !validRegistrationPassword) {
      return;
    }


    setLoading(true);

    try {
      const endpoint = isLogin
        ? "/auth/login"
        : "/auth/register";


      // =====================================
      // PREPARE REQUEST DATA
      // =====================================

      const payload = isLogin
        ? {
            email: email.trim(),
            password,
          }
        : {
            full_name: fullName.trim(),
            email: email.trim(),
            password,
            confirm_password: confirmPassword,
          };


      // =====================================
      // SEND AUTHENTICATION REQUEST
      // =====================================

      const response = await api.post(
        endpoint,
        payload
      );

      const token = response.data?.access_token;

      if (
        typeof token !== "string" ||
        !token
      ) {
        setError(
          "Authentication could not be completed. Please try again."
        );

        return;
      }


      // =====================================
      // SAVE AUTHENTICATION TOKEN
      // =====================================

      try {
        localStorage.setItem(
          "token",
          token
        );

      } catch {
        setError(
          "Unable to save your session. Please allow browser storage."
        );

        return;
      }


      // =====================================
      // REDIRECT TO DASHBOARD
      // =====================================

      navigate("/dashboard", {
        replace: true,
      });

    } catch (requestError) {
      setError(
        getAuthenticationError(
          requestError,
          isLogin
        )
      );

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

    } finally {
      setLoading(false);
    }
  };


  /* =========================================
     MAIN AUTHENTICATION PAGE
  ========================================= */

  return (
    <main className="flex min-h-dvh bg-white">


      {/* =====================================
          LEFT BRANDING SECTION
      ===================================== */}

      <BrandingPanel />


      {/* =====================================
          RIGHT AUTHENTICATION SECTION
      ===================================== */}

      <section className="relative flex min-h-dvh min-w-0 flex-1 flex-col items-center justify-center overflow-hidden bg-slate-50 px-5 py-8 sm:px-8 lg:bg-white lg:px-12 xl:px-16">


        {/* Mobile Background */}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden lg:hidden"
        >

          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-100/70 blur-3xl" />

          <div className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-indigo-100/70 blur-3xl" />

        </div>


        {/* Authentication Container */}

        <div className="relative z-10 w-full max-w-[440px]">


          {/* Mobile Logo */}

          <div className="mb-8 flex flex-col items-center lg:hidden">

            <NerdBookLogo />

            <p className="mt-3 text-sm text-slate-500">

              Study smarter. Learn faster.

            </p>

          </div>


          {/* Authentication Card */}

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none">


            {/* Header Icon */}

            <div
              className={`mb-5 hidden h-14 w-14 items-center justify-center rounded-2xl lg:flex ${
                isLogin
                  ? "bg-blue-50 text-blue-600"
                  : "bg-indigo-50 text-indigo-600"
              }`}
            >

              {isLogin ? (
                <GraduationCap size={29} />
              ) : (
                <UserPlus size={27} />
              )}

            </div>


            {/* =================================
                FORM HEADING
            ================================= */}

            <div className="mb-7">

              <h2
                aria-live="polite"
                className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl"
              >

                {isLogin
                  ? "Welcome back!"
                  : "Create your account"}

              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-500 sm:text-base">

                {isLogin
                  ? "Sign in to continue your learning journey."
                  : "Start your personalized learning journey with NerdBook AI."}

              </p>

            </div>


            {/* =================================
                ERROR NOTIFICATION
            ================================= */}

            {error && (
              <div
                role="alert"
                className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
              >

                <div className="flex items-start gap-3">

                  <CircleAlert
                    size={19}
                    className="mt-0.5 shrink-0 text-red-500"
                  />

                  <p className="text-sm leading-5 text-red-700">

                    {error}

                  </p>

                </div>

                <button
                  type="button"
                  aria-label="Dismiss error"
                  onClick={() => setError("")}
                  className="shrink-0 rounded-lg p-1 text-red-400 transition hover:bg-red-100"
                >

                  <X size={16} />

                </button>

              </div>
            )}


            {/* =================================
                AUTHENTICATION FORM
            ================================= */}

            <form
              onSubmit={handleSubmit}
              noValidate
              className={
                isLogin
                  ? "space-y-5"
                  : "space-y-4"
              }
            >


              {/* ===============================
                  FULL NAME
              =============================== */}

              {!isLogin && (
                <AuthInput
                  label="Full Name"
                  name="full_name"
                  icon={User}
                  value={fullName}
                  inputRef={nameInput}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    setNameError("");
                    setError("");
                  }}
                  onBlur={() => {
                    if (fullName.trim()) {
                      validateFullName();
                    }
                  }}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  disabled={loading}
                  maxLength={100}
                  error={nameError}
                />
              )}


              {/* ===============================
                  EMAIL ADDRESS
              =============================== */}

              <AuthInput
                label="Email Address"
                name="email"
                icon={Mail}
                type="email"
                value={email}
                inputRef={emailInput}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError("");
                  setError("");
                }}
                onBlur={() => {
                  if (email.trim()) {
                    validateEmail();
                  }
                }}
                placeholder="Enter your email address"
                autoComplete="username"
                disabled={loading}
                error={emailError}
              />


              {/* ===============================
                  PASSWORD
              =============================== */}

              <AuthInput
                label="Password"
                name="password"
                icon={LockKeyhole}
                type="password"
                value={password}
                inputRef={passwordInput}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setPasswordError("");
                  setConfirmError("");
                  setError("");
                }}
                onKeyDown={handleCapsLock}
                onKeyUp={handleCapsLock}
                onBlur={() => setCapsLock(false)}
                placeholder={
                  isLogin
                    ? "Enter your password"
                    : "Create a password"
                }
                autoComplete={
                  isLogin
                    ? "current-password"
                    : "new-password"
                }
                disabled={loading}
                error={passwordError}
                visible={showPassword}
                onToggleVisibility={() =>
                  setShowPassword(
                    (previous) => !previous
                  )
                }
              />


              {/* =================================
                  PASSWORD STRENGTH
              ================================= */}

              {!isLogin && password && (
                <div>

                  <div className="mb-2 flex items-center justify-between">

                    <span className="text-xs font-medium text-slate-500">

                      Estimated password strength

                    </span>

                    <span
                      className={`text-xs font-semibold ${strength.textColor}`}
                    >

                      {strength.label}

                    </span>

                  </div>


                  {/* Strength Bar */}

                  <div className="flex gap-1.5">

                    {[1, 2, 3, 4].map((level) => (

                      <div
                        key={level}
                        className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                          level <= strength.score
                            ? strength.color
                            : "bg-slate-100"
                        }`}
                      />

                    ))}

                  </div>

                </div>
              )}


              {/* =================================
                  CONFIRM PASSWORD
              ================================= */}

              {!isLogin && (
                <AuthInput
                  label="Confirm Password"
                  name="confirm_password"
                  icon={LockKeyhole}
                  type="password"
                  value={confirmPassword}
                  inputRef={confirmInput}
                  onChange={(event) => {
                    setConfirmPassword(
                      event.target.value
                    );

                    setConfirmError("");
                    setError("");
                  }}
                  onKeyDown={handleCapsLock}
                  onKeyUp={handleCapsLock}
                  onBlur={() => setCapsLock(false)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  disabled={loading}
                  error={confirmError}
                  visible={showConfirmPassword}
                  onToggleVisibility={() =>
                    setShowConfirmPassword(
                      (previous) => !previous
                    )
                  }
                />
              )}


              {/* =================================
                  PASSWORD MATCHING FEEDBACK
              ================================= */}

              {!isLogin &&
                confirmPassword &&
                !confirmError && (

                <div
                  aria-live="polite"
                  className={`flex items-center gap-2 text-xs font-medium ${
                    passwordsMatch
                      ? "text-emerald-600"
                      : "text-red-600"
                  }`}
                >

                  {passwordsMatch ? (

                    <>
                      <CircleCheck size={15} />

                      Passwords match
                    </>

                  ) : (

                    <>
                      <CircleAlert size={15} />

                      Passwords do not match
                    </>

                  )}

                </div>

              )}


              {/* =================================
                  CAPS LOCK WARNING
              ================================= */}

              {capsLock && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700"
                >

                  <TriangleAlert
                    size={15}
                    className="shrink-0"
                  />

                  Caps Lock is on

                </div>
              )}


              {/* =================================
                  PASSWORD REQUIREMENTS
              ================================= */}

              {!isLogin && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">

                  <div className="flex items-center justify-between gap-2">

                    <h3 className="text-sm font-semibold text-slate-700">

                      Password Requirements

                    </h3>

                    {validRegistrationPassword && (
                      <CircleCheck
                        size={18}
                        className="text-emerald-500"
                      />
                    )}

                  </div>

                  <Requirement
                    fulfilled={hasMinimumLength}
                    text={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  />

                  <Requirement
                    fulfilled={withinMaximumLength}
                    text="Within the 72-byte password limit"
                  />

                  <Requirement
                    fulfilled={hasContent}
                    text="Contains more than spaces"
                  />

                  <Requirement
                    fulfilled={passwordsMatch}
                    text="Both passwords match"
                  />

                </div>
              )}


              {/* =================================
                  SUBMIT BUTTON
              ================================= */}

              <div className="pt-2">

                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/15 transition-all duration-200 hover:from-blue-700 hover:to-indigo-700 hover:shadow-xl hover:shadow-blue-600/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
                >

                  {loading ? (

                    <>

                      <LoaderCircle
                        size={19}
                        className="animate-spin"
                      />

                      {isLogin
                        ? "Signing in..."
                        : "Creating account..."}

                    </>

                  ) : (

                    <>

                      {isLogin
                        ? "Sign In"
                        : "Create Account"}

                      <ArrowRight
                        size={18}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />

                    </>

                  )}

                </button>

              </div>

            </form>


            {/* =================================
                DIVIDER
            ================================= */}

            <div className="my-7 border-t border-slate-100" />


            {/* =================================
                SWITCH AUTHENTICATION MODE
            ================================= */}

            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2 text-center text-sm">

              <span className="text-slate-500">

                {isLogin
                  ? "Don't have an account?"
                  : "Already have an account?"}

              </span>

              <button
                type="button"
                onClick={handleSwitchMode}
                disabled={loading}
                className="rounded font-semibold text-blue-600 transition hover:text-blue-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
              >

                {isLogin
                  ? "Create an account"
                  : "Sign in"}

              </button>

            </div>

          </div>


          {/* =================================
              PAGE FOOTER
          ================================= */}

          <div className="mt-8 text-center">

            <p className="text-xs text-slate-400">

              © {new Date().getFullYear()} NerdBook AI.
              All rights reserved.

            </p>

          </div>

        </div>

      </section>

    </main>
  );
}