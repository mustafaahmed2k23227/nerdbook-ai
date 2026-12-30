import {
  useRef,
  useState,
} from "react";

import {
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Lock,
  X,
  Check,
  CircleCheck,
  CircleAlert,
  LoaderCircle,
  CalendarDays,
  Shield,
  Info,
  ChevronRight,
} from "lucide-react";

import api from "../api/client";


/* =========================================
   PASSWORD CONFIGURATION
========================================= */

const MIN_PASSWORD_LENGTH = 12;

const MAX_PASSWORD_BYTES = 72;


/* =========================================
   COUNT PASSWORD BYTES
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

  let score = 0;

  const length = Array.from(password).length;

  if (length >= 8) score++;

  if (length >= MIN_PASSWORD_LENGTH) score++;

  if (length >= 20) score++;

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
   FORMAT PASSWORD CHANGE DATE
========================================= */

function formatPasswordDate(value) {
  if (!value) {
    return "No password change recorded";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}


/* =========================================
   REUSABLE PASSWORD INPUT
========================================= */

function PasswordInput({
  label,
  name,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>

      <label
        htmlFor={name}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}

        <span className="ml-1 text-red-500">
          *
        </span>

      </label>

      <div className="relative">

        <Lock
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />

        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          required
          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-12 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-50 disabled:bg-slate-50"
        />

        <button
          type="button"
          onClick={() =>
            setVisible((previous) => !previous)
          }
          disabled={disabled}
          aria-label={
            visible
              ? `Hide ${label}`
              : `Show ${label}`
          }
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >

          {visible ? (
            <EyeOff size={18} />
          ) : (
            <Eye size={18} />
          )}

        </button>

      </div>

    </div>
  );
}


/* =========================================
   PASSWORD REQUIREMENT
========================================= */

function Requirement({
  fulfilled,
  text,
}) {
  return (
    <div
      className={`flex items-center gap-2 text-xs transition ${
        fulfilled
          ? "text-emerald-600"
          : "text-slate-500"
      }`}
    >

      <div
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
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
   INITIAL PASSWORD FORM
========================================= */

const emptyPasswords = {
  current_password: "",
  new_password: "",
  confirm_password: "",
};


/* =========================================
   ACCOUNT SECURITY COMPONENT
========================================= */

export default function AccountSecurity({
  passwordChangedAt,
  onPasswordChanged,
  disabled = false,
}) {
  const dialogRef = useRef(null);

  const [passwords, setPasswords] =
    useState(emptyPasswords);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [formKey, setFormKey] =
    useState(0);


  /* =========================================
     PASSWORD VALIDATION
  ========================================= */

  const newPassword = passwords.new_password;

  const confirmPassword =
    passwords.confirm_password;

  const currentPassword =
    passwords.current_password;

  const passwordLength =
    Array.from(newPassword).length;

  const passwordBytes =
    getPasswordBytes(newPassword);

  const hasMinimumLength =
    passwordLength >= MIN_PASSWORD_LENGTH;

  const withinMaximumLength =
    passwordBytes > 0 &&
    passwordBytes <= MAX_PASSWORD_BYTES;

  const hasContent =
    Boolean(newPassword.trim());

  const isDifferent =
    Boolean(currentPassword) &&
    Boolean(newPassword) &&
    newPassword !== currentPassword;

  const passwordsMatch =
    Boolean(confirmPassword) &&
    newPassword === confirmPassword;

  const strength =
    getPasswordStrength(newPassword);

  const isValid =
    Boolean(currentPassword) &&
    hasMinimumLength &&
    withinMaximumLength &&
    hasContent &&
    isDifferent &&
    passwordsMatch;


  /* =========================================
     OPEN MODAL
  ========================================= */

  const openModal = () => {
    setPasswords(emptyPasswords);

    setError("");

    setSuccess("");

    setFormKey((previous) => previous + 1);

    dialogRef.current?.showModal();
  };


  /* =========================================
     CLOSE MODAL
  ========================================= */

  const closeModal = () => {
    if (saving) return;

    dialogRef.current?.close();

    setPasswords(emptyPasswords);

    setError("");
  };


  /* =========================================
     HANDLE INPUT CHANGES
  ========================================= */

  const handleChange = (event) => {
    const { name, value } = event.target;

    setPasswords((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };


  /* =========================================
     CHANGE PASSWORD
  ========================================= */

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isValid || saving) return;

    setSaving(true);

    setError("");

    try {
      const response = await api.put(
        "/auth/change-password",
        {
          current_password:
            passwords.current_password,

          new_password:
            passwords.new_password,

          confirm_password:
            passwords.confirm_password,
        }
      );

      const data = response.data;

      localStorage.setItem(
        "token",
        data.access_token
      );

      setPasswords(emptyPasswords);

      dialogRef.current?.close();

      setSuccess(
        "Password updated successfully. Previous login sessions have been invalidated."
      );

      onPasswordChanged?.(
        data.password_changed_at
      );

    } catch (requestError) {
      const detail =
        requestError.response?.data?.detail;

      if (typeof detail === "string") {
        setError(detail);

      } else {
        setError(
          "Unable to change your password. Please try again."
        );
      }

    } finally {
      setSaving(false);
    }
  };


  /* =========================================
     ACCOUNT SECURITY CARD
  ========================================= */

  return (
    <>

      <section
        id="account-security"

        tabIndex={-1}

        className="
          scroll-mt-8
          rounded-2xl
          border
          border-slate-200
          bg-white
          shadow-sm
          outline-none
          focus-visible:ring-2
          focus-visible:ring-blue-500
          focus-visible:ring-offset-4
        "
      >


        {/* =================================
            SECURITY HEADER
        ================================= */}

        <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-5 md:p-6">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">

              <ShieldCheck size={23} />

            </div>

            <div>

              <h2 className="text-lg font-semibold text-slate-800">
                Account Security
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Manage your password and account access.
              </p>

            </div>

          </div>

          <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 sm:inline-flex">

            <Shield size={14} />

            Password protection

          </span>

        </div>


        {/* =================================
            SECURITY CONTENT
        ================================= */}

        <div className="space-y-5 p-5 md:p-6">


          {/* Success Notification */}

          {success && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
            >

              <div className="flex items-center gap-3">

                <CircleCheck
                  size={20}
                  className="shrink-0"
                />

                <span>{success}</span>

              </div>

              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setSuccess("")}
                className="rounded-lg p-1 hover:bg-emerald-100"
              >

                <X size={17} />

              </button>

            </div>
          )}


          {/* Password Management */}

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex items-start gap-4">

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

                <KeyRound size={21} />

              </div>

              <div>

                <h3 className="font-semibold text-slate-800">
                  Password
                </h3>

                <p className="mt-1 text-sm tracking-widest text-slate-500">
                  ••••••••••••
                </p>

                <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">

                  <CalendarDays
                    size={14}
                    className="shrink-0"
                  />

                  <span>

                    {passwordChangedAt
                      ? `Last changed ${formatPasswordDate(
                          passwordChangedAt
                        )}`
                      : "No password change recorded"}

                  </span>

                </div>

              </div>

            </div>


            {/* Change Password Button */}

            <button
              type="button"
              onClick={openModal}
              disabled={disabled}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700 transition hover:border-blue-300 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >

              <KeyRound size={17} />

              Change Password

              <ChevronRight size={16} />

            </button>

          </div>


          {/* Security Information */}

          <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4">

            <Info
              size={18}
              className="mt-0.5 shrink-0 text-blue-600"
            />

            <div>

              <p className="text-sm font-medium text-blue-800">
                Keep your account protected
              </p>

              <p className="mt-1 text-xs leading-5 text-blue-700">
                Choose a long, unique password that you do
                not use on other websites.
              </p>

            </div>

          </div>

        </div>

      </section>


      {/* =========================================
          CHANGE PASSWORD MODAL
      ========================================= */}

      <dialog
        ref={dialogRef}
        aria-labelledby="change-password-title"
        onCancel={(event) => {
          if (saving) {
            event.preventDefault();
          } else {
            setPasswords(emptyPasswords);
            setError("");
          }
        }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm"
      >


        {/* Modal Header */}

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5 md:p-6">

          <div className="flex items-center gap-3">

            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">

              <KeyRound size={24} />

            </div>

            <div>

              <h2
                id="change-password-title"
                className="text-lg font-bold text-slate-900"
              >
                Change Password
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Update your NerdBook AI password.
              </p>

            </div>

          </div>

          <button
            type="button"
            disabled={saving}
            onClick={closeModal}
            aria-label="Close password dialog"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >

            <X size={20} />

          </button>

        </div>


        {/* Password Form */}

        <form
          key={formKey}
          onSubmit={handleSubmit}
          className="space-y-5 p-5 md:p-6"
        >


          {/* Current Password */}

          <PasswordInput
            label="Current Password"
            name="current_password"
            value={currentPassword}
            onChange={handleChange}
            placeholder="Enter your current password"
            autoComplete="current-password"
            disabled={saving}
          />


          {/* New Password */}

          <PasswordInput
            label="New Password"
            name="new_password"
            value={newPassword}
            onChange={handleChange}
            placeholder="Enter your new password"
            autoComplete="new-password"
            disabled={saving}
          />


          {/* =================================
              PASSWORD STRENGTH INDICATOR
          ================================= */}

          {newPassword && (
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


          {/* Confirm Password */}

          <PasswordInput
            label="Confirm New Password"
            name="confirm_password"
            value={confirmPassword}
            onChange={handleChange}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            disabled={saving}
          />


          {/* Password Matching Feedback */}

          {confirmPassword && (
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
              PASSWORD REQUIREMENTS
          ================================= */}

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">

            <h3 className="text-sm font-semibold text-slate-700">
              Password Requirements
            </h3>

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
              fulfilled={isDifferent}
              text="Different from your current password"
            />

            <Requirement
              fulfilled={passwordsMatch}
              text="Both new passwords match"
            />

          </div>


          {/* Session Information */}

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-100 bg-amber-50 p-3">

            <Info
              size={17}
              className="mt-0.5 shrink-0 text-amber-600"
            />

            <p className="text-xs leading-5 text-amber-700">
              Changing your password will invalidate
              previous login sessions. You will remain
              signed in on this browser.
            </p>

          </div>


          {/* Error Notification */}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >

              <CircleAlert
                size={18}
                className="mt-0.5 shrink-0"
              />

              <span>{error}</span>

            </div>
          )}


          {/* =================================
              MODAL ACTION BUTTONS
          ================================= */}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row">

            <button
              type="button"
              onClick={closeModal}
              disabled={saving}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >

              Cancel

            </button>

            <button
              type="submit"
              disabled={!isValid || saving}
              className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >

              {saving ? (

                <>
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />

                  Updating...
                </>

              ) : (

                <>
                  <ShieldCheck size={17} />

                  Update Password
                </>

              )}

            </button>

          </div>

        </form>

      </dialog>

    </>
  );
}