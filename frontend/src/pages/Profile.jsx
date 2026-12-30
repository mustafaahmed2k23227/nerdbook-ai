import {
  useEffect,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import {
  User,
  UserRound,
  Mail,
  GraduationCap,
  BookOpen,
  Building2,
  Pencil,
  Save,
  X,
  Lock,
  LogOut,
  CircleCheck,
  CircleAlert,
  LoaderCircle,
  ShieldCheck,
  RefreshCw,
  ChevronDown,
  Camera,
  Trash2,
  CalendarDays,
  Upload,
  Target,
} from "lucide-react";

import Sidebar from "../components/Sidebar";
import Loader from "../components/Loader";
import AccountSecurity from "../components/AccountSecurity";
import api from "../api/client";

/* =========================================
   SEMESTER OPTIONS
========================================= */

const semesters = [
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "6th",
  "7th",
  "8th",
];


/* =========================================
   IMAGE CONFIGURATION
========================================= */

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];


/* =========================================
   GENERATE USER INITIALS
========================================= */

function getInitials(name, email) {
  const words = (name || "")
    .trim()
    .split(/\s+/);

  if (words.length >= 2) {
    return (
      words[0][0] +
      words[words.length - 1][0]
    ).toUpperCase();
  }

  if (words[0]) {
    return words[0]
      .slice(0, 2)
      .toUpperCase();
  }

  return (email || "NB")
    .slice(0, 2)
    .toUpperCase();
}


/* =========================================
   NORMALIZE PROFILE DATA
========================================= */

function normalizeProfile(data) {
  return {
    email: data.email || "",

    full_name: data.full_name || "",

    gender: data.gender || "",

    semester: data.semester || "",

    university: data.university || "",

    degree: data.degree || "",

    avatar: data.avatar || null,

    created_at: data.created_at || null,

    password_changed_at:
      data.password_changed_at || null,
  };
}


/* =========================================
   FORMAT ACCOUNT CREATION DATE
========================================= */

function formatDate(value) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}


/* =========================================
   CALCULATE PROFILE COMPLETION
========================================= */

function getCompletion(profile) {
  const fields = [
    profile.full_name?.trim(),
    profile.gender,
    profile.semester,
    profile.university?.trim(),
    profile.degree?.trim(),
    profile.avatar,
  ];

  const completed = fields.filter(Boolean).length;

  return {
    completed,
    total: fields.length,
    percentage: Math.round(
      (completed / fields.length) * 100
    ),
  };
}


/* =========================================
   RESIZE AND COMPRESS IMAGE
========================================= */

async function compressImage(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error(
      "Please select a JPG, PNG or WEBP image."
    );
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error(
      "Your profile picture must be smaller than 5 MB."
    );
  }

  let bitmap;

  try {
    bitmap = await createImageBitmap(file);

    const canvas = document.createElement("canvas");

    canvas.width = 256;
    canvas.height = 256;

    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error();
    }

    const size = Math.min(
      bitmap.width,
      bitmap.height
    );

    const startX = (bitmap.width - size) / 2;

    const startY = (bitmap.height - size) / 2;

    context.fillStyle = "#ffffff";

    context.fillRect(0, 0, 256, 256);

    context.imageSmoothingEnabled = true;

    context.imageSmoothingQuality = "high";

    context.drawImage(
      bitmap,
      startX,
      startY,
      size,
      size,
      0,
      0,
      256,
      256
    );

    const result = canvas.toDataURL(
      "image/jpeg",
      0.85
    );

    if (result.length > 180000) {
      throw new Error();
    }

    return result;

  } catch {
    throw new Error(
      "Unable to process this image. Please choose another picture."
    );

  } finally {
    bitmap?.close();
  }
}


/* =========================================
   REUSABLE SECTION HEADER
========================================= */

function SectionHeader({
  icon: Icon,
  title,
  description,
  color,
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-600",
    purple: "bg-purple-50 text-purple-600",
    green: "bg-emerald-50 text-emerald-600",
    slate: "bg-slate-100 text-slate-600",
  };

  return (
    <div className="flex items-center gap-3">

      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${colors[color]}`}
      >
        <Icon size={22} />
      </div>

      <div>

        <h2 className="text-lg font-semibold text-slate-800">
          {title}
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>

      </div>

    </div>
  );
}


/* =========================================
   REUSABLE PROFILE FIELD
========================================= */

function ProfileField({
  label,
  name,
  icon: Icon,
  value,
  onChange,
  editing,
  disabled,
  placeholder,
  options,
  maxLength,
  error,
  inputRef,
  required = false,
  locked = false,
}) {
  const editable = editing && !locked;

  const inputStyle = `
    w-full rounded-xl border py-3
    pl-11 pr-10 text-sm outline-none
    transition-all duration-200
    disabled:opacity-100
    ${
      error
        ? "border-red-400 ring-2 ring-red-50"
        : editable
          ? "border-slate-200 bg-white text-slate-800 focus:border-blue-500 focus:ring-4 focus:ring-blue-50"
          : "border-slate-200 bg-slate-50 text-slate-700"
    }
  `;

  return (
    <div>

      <div className="mb-2 flex items-center justify-between">

        <label
          htmlFor={name}
          className="text-sm font-medium text-slate-700"
        >
          {label}

          {required && editable && (
            <span className="ml-1 text-red-500">
              *
            </span>
          )}

        </label>

        {locked && (
          <span className="flex items-center gap-1 text-xs text-slate-400">

            <Lock size={12} />

            Read only

          </span>
        )}

      </div>


      <div className="relative">

        <Icon
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />

        {options ? (

          <select
            id={name}
            name={name}
            value={value}
            onChange={onChange}
            disabled={!editable || disabled}
            className={`${inputStyle} appearance-none ${
              editable ? "cursor-pointer" : ""
            }`}
          >

            <option value="">
              {editable
                ? placeholder
                : "Not provided"}
            </option>

            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}

          </select>

        ) : (

          <input
            ref={inputRef}
            id={name}
            name={name}
            type={name === "email" ? "email" : "text"}
            value={value}
            onChange={onChange}
            readOnly={!editable}
            disabled={disabled}
            required={required && editable}
            maxLength={maxLength}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error ? `${name}-error` : undefined
            }
            placeholder={
              editable
                ? placeholder
                : "Not provided"
            }
            className={inputStyle}
          />

        )}


        {locked && (
          <Lock
            size={16}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
          />
        )}

        {options && editable && (
          <ChevronDown
            size={18}
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-400"
          />
        )}

      </div>


      {error && (
        <p
          id={`${name}-error`}
          role="alert"
          className="mt-2 flex items-center gap-1.5 text-xs text-red-600"
        >
          <CircleAlert size={14} />

          {error}
        </p>
      )}

    </div>
  );
}


/* =========================================
   MAIN PROFILE COMPONENT
========================================= */

export default function Profile() {
  const navigate = useNavigate();

  const logoutDialog = useRef(null);

  const imageInput = useRef(null);

  const nameInput = useRef(null);

  const [profile, setProfile] = useState(null);

  const [formData, setFormData] = useState(null);

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState(false);

  const [processingImage, setProcessingImage] =
    useState(false);

  const [notification, setNotification] =
    useState(null);

  const [loadError, setLoadError] =
    useState(false);

  const [retry, setRetry] = useState(0);

  const [nameError, setNameError] =
    useState("");


  /* =========================================
     FETCH PROFILE
  ========================================= */

  useEffect(() => {
    const controller = new AbortController();

    const fetchProfile = async () => {
      try {
        const response = await api.get(
          "/auth/me",
          {
            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) return;

        const data = normalizeProfile(
          response.data
        );

        setProfile(data);

        setFormData(data);

        setLoadError(false);

      } catch (error) {
        if (controller.signal.aborted) return;

        console.error(
          "Profile loading failed:",
          error
        );

        setLoadError(true);

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchProfile();

    return () => controller.abort();

  }, [retry]);


  /* =========================================
     HIDE SUCCESS NOTIFICATIONS
  ========================================= */

  useEffect(() => {
    if (notification?.type !== "success") {
      return;
    }

    const timer = setTimeout(() => {
      setNotification(null);
    }, 4000);

    return () => clearTimeout(timer);

  }, [notification]);


  /* =========================================
     EDIT PROFILE
  ========================================= */

  const handleEdit = () => {
    setFormData({ ...profile });

    setEditing(true);

    setNotification(null);

    setNameError("");
  };


  /* =========================================
     CANCEL PROFILE EDITING
  ========================================= */

  const handleCancel = () => {
    setFormData({ ...profile });

    setEditing(false);

    setNotification(null);

    setNameError("");
  };


  /* =========================================
     INPUT CHANGES
  ========================================= */

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (name === "full_name") {
      setNameError("");
    }

    setNotification(null);
  };


  /* =========================================
     UPLOAD PROFILE PICTURE
  ========================================= */

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    setProcessingImage(true);

    setNotification(null);

    try {
      const compressedImage =
        await compressImage(file);

      setFormData((previous) => ({
        ...previous,
        avatar: compressedImage,
      }));

    } catch (error) {
      setNotification({
        type: "error",
        message: error.message,
      });

    } finally {
      setProcessingImage(false);
    }
  };


  /* =========================================
     REMOVE PROFILE PICTURE
  ========================================= */

  const handleRemoveImage = () => {
    setFormData((previous) => ({
      ...previous,
      avatar: null,
    }));

    setNotification(null);
  };


  /* =========================================
     CHECK UNSAVED CHANGES
  ========================================= */

  const hasChanges =
    profile &&
    formData &&
    (
      formData.full_name.trim() !==
        profile.full_name.trim() ||

      formData.gender !==
        profile.gender ||

      formData.semester !==
        profile.semester ||

      formData.university.trim() !==
        profile.university.trim() ||

      formData.degree.trim() !==
        profile.degree.trim() ||

      formData.avatar !==
        profile.avatar
    );


  /* =========================================
     SAVE PROFILE
  ========================================= */

  const handleUpdate = async (event) => {
    event.preventDefault();

    if (
      !editing ||
      saving ||
      processingImage ||
      !hasChanges
    ) {
      return;
    }

    const fullName = formData.full_name.trim();

    if (!fullName) {
      setNameError("Full name is required.");

      nameInput.current?.focus();

      return;
    }

    if (fullName.length < 2) {
      setNameError(
        "Full name must contain at least 2 characters."
      );

      nameInput.current?.focus();

      return;
    }

    setSaving(true);

    setNotification(null);

    try {
      const payload = {
        full_name: fullName,
        gender: formData.gender,
        semester: formData.semester,
        university: formData.university.trim(),
        degree: formData.degree.trim(),
      };

      // Send the image only when it changes

      if (formData.avatar !== profile.avatar) {
        payload.avatar = formData.avatar;
      }

      const response = await api.put(
        "/auth/me",
        payload
      );

      const updatedProfile = normalizeProfile(
        response.data
      );

      setProfile(updatedProfile);

      setFormData(updatedProfile);

      setEditing(false);

      setNameError("");

      setNotification({
        type: "success",
        message:
          "Your profile has been updated successfully.",
      });

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

    } catch (error) {
      const detail = error.response?.data?.detail;

      let message =
        "Unable to update your profile. Please try again.";

      if (typeof detail === "string") {
        message = detail;
      }

      if (Array.isArray(detail) && detail.length) {
        message = detail[0].msg;
      }

      setNotification({
        type: "error",
        message,
      });

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

    } finally {
      setSaving(false);
    }
  };


  /* =========================================
     LOGOUT
  ========================================= */

  const handleLogout = () => {
    localStorage.removeItem("token");

    navigate("/", {
      replace: true,
    });
  };


  /* =========================================
     LOADING STATE
  ========================================= */

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">

        <Sidebar />

        <div className="flex flex-1 items-center justify-center">

          <Loader text="Loading your profile..." />

        </div>

      </div>
    );
  }


  /* =========================================
     ERROR STATE
  ========================================= */

  if (loadError || !profile || !formData) {
    return (
      <div className="flex min-h-screen bg-slate-50">

        <Sidebar />

        <main className="flex flex-1 items-center justify-center p-6">

          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">

            <CircleAlert
              size={42}
              className="mx-auto mb-4 text-red-500"
            />

            <h2 className="text-xl font-semibold text-slate-800">
              Unable to load profile
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Please check your connection and try again.
            </p>

            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setLoadError(false);
                setRetry((previous) => previous + 1);
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700"
            >
              <RefreshCw size={16} />

              Try Again

            </button>

          </div>

        </main>

      </div>
    );
  }


  /* =========================================
     PROFILE DISPLAY DATA
  ========================================= */

  const displayProfile = editing
    ? formData
    : profile;

  const completion = getCompletion(
    displayProfile
  );

  const memberSince = formatDate(
    profile.created_at
  );

  const busy = saving || processingImage;


/* =========================================
   MAIN PAGE
========================================= */

return (
  <div className="flex min-h-screen bg-slate-50">


    {/* =====================================
          SIDEBAR WITH PROFILE INTEGRATION
       ===================================== */}

    <Sidebar
      profile={profile}

      busy={busy}

      onLogout={() =>
      logoutDialog.current?.showModal()
      }
      />


      {/* =====================================
           PROFILE PAGE CONTENT
        ===================================== */}

      <main className="min-w-0 flex-1 p-4 pb-28 md:p-8 md:pb-10">
        <div className="mx-auto max-w-6xl space-y-6">


          {/* =================================
              PAGE HEADER
          ================================= */}

          <div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              My Profile
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Manage your personal and academic information.
            </p>

          </div>


          {/* =================================
              NOTIFICATIONS
          ================================= */}

          {notification && (
            <div
              role={
                notification.type === "success"
                  ? "status"
                  : "alert"
              }
              className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
                notification.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >

              <div className="flex items-center gap-3">

                {notification.type === "success" ? (
                  <CircleCheck
                    size={20}
                    className="shrink-0"
                  />
                ) : (
                  <CircleAlert
                    size={20}
                    className="shrink-0"
                  />
                )}

                {notification.message}

              </div>

              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setNotification(null)}
              >
                <X size={18} />
              </button>

            </div>
          )}


          {/* =================================
              PROFILE OVERVIEW
          ================================= */}

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">


            {/* Gradient Banner */}

            <div className="relative h-28 overflow-hidden bg-linear-to-r from-blue-600 via-blue-500 to-indigo-600 md:h-36">

              <div className="absolute -right-10 -top-24 h-72 w-72 rounded-full bg-white/10" />

              <div className="absolute right-36 -bottom-24 h-52 w-52 rounded-full bg-white/10" />

              <div className="absolute right-6 top-6 flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-4 py-2 text-xs font-medium text-white">

                <GraduationCap size={17} />

                NerdBook AI

              </div>

            </div>


            <div className="px-5 pb-6 md:px-8 md:pb-8">

              <div className="relative -mt-12 mb-5 flex items-end justify-between gap-3">


                {/* Profile Picture */}

                <div className="relative">

                  <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-3xl border-4 border-white bg-linear-to-br from-blue-100 to-indigo-100 text-3xl font-bold text-blue-700 shadow-md md:h-32 md:w-32 md:text-4xl">

                    {processingImage ? (

                      <LoaderCircle
                        size={32}
                        className="animate-spin text-blue-600"
                      />

                    ) : displayProfile.avatar ? (

                      <img
                        src={displayProfile.avatar}
                        alt="Profile"
                        className="h-full w-full object-cover"
                      />

                    ) : (

                      getInitials(
                        displayProfile.full_name,
                        displayProfile.email
                      )

                    )}

                  </div>


                  {/* Camera Button */}

                  {editing && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label="Upload profile picture"
                      onClick={() =>
                        imageInput.current?.click()
                      }
                      className="absolute -bottom-2 -right-2 flex h-10 w-10 items-center justify-center rounded-full border-4 border-white bg-blue-600 text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Camera size={17} />
                    </button>
                  )}

                  <input
                    ref={imageInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={!editing || busy}
                  />

                </div>


                {/* Edit Profile */}

                {!editing ? (

                  <button
                    type="button"
                    onClick={handleEdit}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 active:scale-95 md:px-5"
                  >
                    <Pencil size={16} />

                    Edit Profile

                  </button>

                ) : (

                  <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">

                    <Pencil size={14} />

                    Editing

                  </span>

                )}

              </div>


              {/* Upload Options */}

              {editing && (
                <div className="mb-5 mt-6">

                  <div className="flex flex-wrap gap-3">

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        imageInput.current?.click()
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                    >
                      <Upload size={15} />

                      {formData.avatar
                        ? "Change Photo"
                        : "Upload Photo"}

                    </button>

                    {formData.avatar && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleRemoveImage}
                        className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-50"
                      >
                        <Trash2 size={15} />

                        Remove Photo

                      </button>
                    )}

                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    JPG, PNG or WEBP. Maximum size 5 MB.
                    Photos are automatically cropped to a square.
                  </p>

                </div>
              )}


              {/* User Information */}

              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">

                <div className="min-w-0">

                  <h2 className="wrap-anywhere text-xl font-bold text-slate-900 md:text-2xl">

                    {displayProfile.full_name.trim() ||
                      "Student"}

                  </h2>

                  <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">

                    <Mail
                      size={16}
                      className="shrink-0"
                    />

                    <span className="wrap-anywhere">
                      {profile.email}
                    </span>

                  </div>


                  {/* University */}

                  {displayProfile.university.trim() && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">

                      <Building2
                        size={16}
                        className="shrink-0"
                      />

                      <span className="wrap-anywhere">
                        {displayProfile.university}
                      </span>

                    </div>
                  )}


                  {/* Badges */}

                  <div className="mt-4 flex flex-wrap gap-2">

                    <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">

                      <GraduationCap size={15} />

                      Student

                    </span>

                    {displayProfile.semester && (
                      <span className="inline-flex items-center gap-2 rounded-full bg-purple-50 px-3 py-1.5 text-xs font-medium text-purple-700">

                        <BookOpen size={15} />

                        {displayProfile.semester} Semester

                      </span>
                    )}

                    {displayProfile.degree.trim() && (
                      <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">

                        <GraduationCap
                          size={15}
                          className="shrink-0"
                        />

                        <span className="wrap-anywhere">
                          {displayProfile.degree}
                        </span>

                      </span>
                    )}

                  </div>

                </div>


                {/* Account Creation Date */}

                {memberSince && (
                  <div className="flex shrink-0 items-center gap-2 text-xs text-slate-500">

                    <CalendarDays size={16} />

                    Member since {memberSince}

                  </div>
                )}

              </div>

            </div>

          </section>


          {/* =================================
              PROFILE COMPLETION
          ================================= */}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">

            <div className="flex items-center justify-between gap-3">

              <SectionHeader
                icon={
                  completion.percentage === 100
                    ? CircleCheck
                    : Target
                }
                title="Profile Completion"
                description={
                  completion.percentage === 100
                    ? "Your profile is complete."
                    : `${completion.completed} of ${completion.total} profile details completed`
                }
                color={
                  completion.percentage === 100
                    ? "green"
                    : "blue"
                }
              />

              <span
                className={`shrink-0 text-xl font-bold md:text-2xl ${
                  completion.percentage === 100
                    ? "text-emerald-600"
                    : "text-blue-600"
                }`}
              >

                {completion.percentage}%

              </span>

            </div>


            {/* Progress Bar */}

            <div
              role="progressbar"
              aria-label="Profile completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={completion.percentage}
              className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100"
            >

              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  completion.percentage === 100
                    ? "bg-emerald-500"
                    : "bg-linear-to-r from-blue-500 to-indigo-500"
                }`}
                style={{
                  width: `${completion.percentage}%`,
                }}
              />

            </div>


            {/* Missing Details */}

            {completion.percentage < 100 && (
              <div className="mt-4 flex flex-wrap gap-2">

                {[
                  {
                    label: "Full Name",
                    value: displayProfile.full_name.trim(),
                  },
                  {
                    label: "Gender",
                    value: displayProfile.gender,
                  },
                  {
                    label: "Semester",
                    value: displayProfile.semester,
                  },
                  {
                    label: "University",
                    value: displayProfile.university.trim(),
                  },
                  {
                    label: "Degree",
                    value: displayProfile.degree.trim(),
                  },
                  {
                    label: "Profile Photo",
                    value: displayProfile.avatar,
                  },
                ]
                  .filter((item) => !item.value)
                  .map((item) => (
                    <span
                      key={item.label}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500"
                    >
                      Add {item.label}
                    </span>
                  ))}

              </div>
            )}

            <p className="mt-3 text-xs text-slate-400">
              Additional academic details and your photo are optional.
            </p>

          </section>


          {/* =================================
              PROFILE FORM
          ================================= */}

          <form
            onSubmit={handleUpdate}
            className="space-y-6"
            noValidate
          >


            {/* ===============================
                PERSONAL INFORMATION
            =============================== */}

            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">

              <div className="border-b border-slate-100 p-5 md:p-6">

                <SectionHeader
                  icon={User}
                  title="Personal Information"
                  description="Your personal and contact details."
                  color="blue"
                />

              </div>

              <div className="grid grid-cols-1 gap-6 p-5 md:p-6 lg:grid-cols-2">


                {/* Full Name */}

                <ProfileField
                  label="Full Name"
                  name="full_name"
                  icon={User}
                  value={formData.full_name}
                  onChange={handleChange}
                  editing={editing}
                  disabled={saving}
                  placeholder="Enter your full name"
                  maxLength={100}
                  error={nameError}
                  inputRef={nameInput}
                  required
                />


                {/* Email */}

                <ProfileField
                  label="Email Address"
                  name="email"
                  icon={Mail}
                  value={profile.email}
                  editing={false}
                  locked
                />


                {/* Gender */}

                <ProfileField
                  label="Gender"
                  name="gender"
                  icon={UserRound}
                  value={formData.gender}
                  onChange={handleChange}
                  editing={editing}
                  disabled={saving}
                  placeholder="Select gender"
                  options={[
                    {
                      value: "Male",
                      label: "Male",
                    },
                    {
                      value: "Female",
                      label: "Female",
                    },
                  ]}
                />

              </div>

            </section>


            {/* ===============================
                ACADEMIC INFORMATION
            =============================== */}

            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">

              <div className="border-b border-slate-100 p-5 md:p-6">

                <SectionHeader
                  icon={GraduationCap}
                  title="Academic Information"
                  description="Your university, degree and current semester."
                  color="purple"
                />

              </div>

              <div className="grid grid-cols-1 gap-6 p-5 md:p-6 lg:grid-cols-2">


                {/* University */}

                <div className="lg:col-span-2">

                  <ProfileField
                    label="University / Institution"
                    name="university"
                    icon={Building2}
                    value={formData.university}
                    onChange={handleChange}
                    editing={editing}
                    disabled={saving}
                    placeholder="Enter your university name"
                    maxLength={150}
                  />

                </div>


                {/* Degree */}

                <ProfileField
                  label="Degree Program"
                  name="degree"
                  icon={GraduationCap}
                  value={formData.degree}
                  onChange={handleChange}
                  editing={editing}
                  disabled={saving}
                  placeholder="e.g. BS Software Engineering"
                  maxLength={120}
                />


                {/* Semester */}

                <ProfileField
                  label="Current Semester"
                  name="semester"
                  icon={BookOpen}
                  value={formData.semester}
                  onChange={handleChange}
                  editing={editing}
                  disabled={saving}
                  placeholder="Select semester"
                  options={semesters.map((semester) => ({
                    value: semester,
                    label: `${semester} Semester`,
                  }))}
                />

              </div>

            </section>


            {/* ===============================
                SAVE AND CANCEL BUTTONS
            =============================== */}

            {editing && (
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">

                <div>

                  {hasChanges && (
                    <p className="flex items-center gap-2 text-xs font-medium text-amber-600">

                      <span className="h-2 w-2 rounded-full bg-amber-500" />

                      You have unsaved changes

                    </p>
                  )}

                </div>

                <div className="flex gap-3">


                  {/* Cancel */}

                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={busy}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:flex-none"
                  >

                    <X size={17} />

                    Cancel

                  </button>


                  {/* Save */}

                  <button
                    type="submit"
                    disabled={busy || !hasChanges}
                    className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                  >

                    {saving ? (
                      <>
                        <LoaderCircle
                          size={17}
                          className="animate-spin"
                        />

                        Saving...
                      </>
                    ) : (
                      <>
                        <Save size={17} />

                        Save Changes
                      </>
                    )}

                  </button>

                </div>

              </div>
            )}

          </form>

          {/* =========================================
                ACCOUNT SECURITY
            ========================================= */}

            <AccountSecurity
              passwordChangedAt={
                profile.password_changed_at
              }

              disabled={busy || editing}

              onPasswordChanged={(changedAt) => {

                setProfile((previous) => ({
                  ...previous,

                  password_changed_at: changedAt,
                }));

                setFormData((previous) => ({
                  ...previous,

                  password_changed_at: changedAt,
                }));

              }}
            />

          {/* =================================
              ACCOUNT MANAGEMENT
          ================================= */}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">

            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

              <SectionHeader
                icon={ShieldCheck}
                title="Account Management"
                description="Manage your current NerdBook AI session."
                color="slate"
              />

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  logoutDialog.current?.showModal()
                }
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-medium text-red-600 transition hover:bg-red-100 disabled:opacity-50"
              >

                <LogOut size={18} />

                Log Out

              </button>

            </div>

          </section>

        </div>

      </main>


      {/* =========================================
          LOGOUT CONFIRMATION MODAL
      ========================================= */}

      <dialog
        ref={logoutDialog}
        aria-labelledby="logout-title"
        aria-describedby="logout-description"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 bg-white p-0 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm"
      >

        <div className="p-6 md:p-8">

          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50">

            <LogOut
              size={30}
              className="text-red-500"
            />

          </div>

          <div className="text-center">

            <h2
              id="logout-title"
              className="text-xl font-bold text-slate-900"
            >
              Log out of NerdBook AI?
            </h2>

            <p
              id="logout-description"
              className="mt-3 text-sm leading-6 text-slate-500"
            >
              Are you sure you want to log out of your
              account? You will need to sign in again
              to access your study materials.
            </p>

            {editing && hasChanges && (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
                Your unsaved profile changes will be lost.
              </p>
            )}

          </div>

          <div className="mt-7 flex gap-3">

            <button
              type="button"
              onClick={() =>
                logoutDialog.current?.close()
              }
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-700"
            >

              <LogOut size={17} />

              Log Out

            </button>

          </div>

        </div>

      </dialog>

    </div>
  );
}