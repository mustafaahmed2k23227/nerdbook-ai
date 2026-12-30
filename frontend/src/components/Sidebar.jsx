import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  BookOpen,
  Sparkles,
  Files,
  ChartNoAxesCombined,
  CalendarDays,
  CodeXml,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  UserRound,
  ShieldCheck,
  LogOut,
} from "lucide-react";

import api from "../api/client";


/* =========================================
   SIDEBAR CONFIGURATION
========================================= */

const STORAGE_KEY = "nerdbook.sidebar.collapsed";


/* =========================================
   NAVIGATION GROUPS
========================================= */

const navigationGroups = [

  {
    title: "Workspace",

    items: [

      {
        label: "My Documents",
        short: "Documents",
        path: "/dashboard",
        icon: Files,
      },

      {
        label: "Analytics",
        path: "/analytics",
        icon: ChartNoAxesCombined,
      },

      {
        label: "Study Planner",
        short: "Planner",
        path: "/planner",
        icon: CalendarDays,
      },

    ],
  },

  {
    title: "Learning Tools",

    items: [

      {
        label: "C++ Dry Run",
        short: "Dry Run",
        path: "/dryrun",
        icon: CodeXml,
      },

    ],
  },

];


/* =========================================
   MOBILE NAVIGATION ITEMS
========================================= */

const mobileItems = navigationGroups.flatMap(
  (group) => group.items
);


/* =========================================
   LOAD SAVED SIDEBAR PREFERENCE
========================================= */

function getSavedSidebarState() {
  try {
    return (
      localStorage.getItem(STORAGE_KEY) === "true"
    );

  } catch {
    return false;
  }
}


/* =========================================
   GENERATE STUDENT INITIALS
========================================= */

function getInitials(user) {
  const name =
    user?.full_name?.trim() ||
    user?.email ||
    "Student";

  const words = name.split(/\s+/);

  if (words.length >= 2) {
    return (
      words[0][0] +
      words[words.length - 1][0]
    ).toUpperCase();
  }

  return words[0]
    .slice(0, 2)
    .toUpperCase();
}


/* =========================================
   REUSABLE PROFILE AVATAR
========================================= */

function Avatar({
  user,
  small = false,
}) {
  const [imageFailed, setImageFailed] =
    useState(false);

  return (

    <span
      className={`
        grid
        shrink-0
        place-items-center
        overflow-hidden
        rounded-full
        bg-linear-to-br
        from-blue-500
        to-indigo-600
        font-bold
        uppercase
        text-white
        ring-1
        ring-white/25

        ${
          small
            ? "size-7 text-[10px]"
            : "size-10 text-sm"
        }
      `}
    >

      {user?.avatar && !imageFailed ? (

        <img
          src={user.avatar}
          alt=""
          onError={() => setImageFailed(true)}
          className="size-full object-cover"
        />

      ) : (

        getInitials(user)

      )}

    </span>

  );
}


/* =========================================
   PROFILE CARD AND ACCOUNT DROPDOWN
========================================= */

function AccountMenu({
  user,
  mobile = false,
  collapsed = false,
  active,
  busy,
  onLogout,
}) {

  const [open, setOpen] = useState(false);

  const menuRef = useRef(null);

  const triggerRef = useRef(null);


  /* =========================================
     STUDENT INFORMATION
  ========================================= */

  const displayName =
    user?.full_name?.trim() ||
    user?.email ||
    "Student";

  const semester = user?.semester
    ? `${user.semester} Semester`
    : "Student";

  const menuId = mobile
    ? "mobile-account-menu"
    : "desktop-account-menu";


  /* =========================================
     CLOSE MENU WHEN CLICKING OUTSIDE
  ========================================= */

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event) {
      if (
        !menuRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleResize() {
      setOpen(false);
    }

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    document.addEventListener(
      "focusin",
      handleOutsideClick
    );

    window.addEventListener(
      "resize",
      handleResize
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );

      document.removeEventListener(
        "focusin",
        handleOutsideClick
      );

      window.removeEventListener(
        "resize",
        handleResize
      );
    };

  }, [open]);


  /* =========================================
     CLOSE DROPDOWN
  ========================================= */

  function closeMenu() {
    setOpen(false);

    triggerRef.current?.focus();
  }


  /* =========================================
     DROPDOWN ITEM STYLE
  ========================================= */

  const menuItemStyle = `
    flex
    w-full
    items-center
    gap-3
    rounded-xl
    px-3
    py-3
    text-sm
    font-medium
    transition-colors
    duration-200
    hover:bg-white/10
    focus-visible:outline-2
    focus-visible:outline-blue-300
  `;


  /* =========================================
     PROFILE CARD
  ========================================= */

  return (

    <div
      ref={menuRef}
      className="relative min-w-0"

      onKeyDown={(event) => {
        if (event.key === "Escape") {
          closeMenu();
        }
      }}
    >


      {/* =====================================
          PROFILE BUTTON
      ===================================== */}

      <button
        ref={triggerRef}
        type="button"

        aria-expanded={open}

        aria-controls={menuId}

        aria-label={`Account options for ${displayName}`}

        title={
          collapsed
            ? displayName
            : undefined
        }

        onClick={() =>
          setOpen((previous) => !previous)
        }

        className={`
          flex
          w-full
          cursor-pointer
          items-center
          rounded-xl
          transition-colors
          duration-200
          focus-visible:outline-2
          focus-visible:outline-blue-300

          ${
            mobile
              ? `
                min-h-14
                flex-col
                justify-center
                gap-1
                text-[10px]
                min-[375px]:text-xs
              `
              : collapsed
                ? "justify-center py-2"
                : "gap-3 p-2 text-left"
          }

          ${
            active || open
              ? "bg-blue-500/15 text-blue-200"
              : "text-slate-200 hover:bg-white/10"
          }
        `}
      >


        {/* Student Avatar */}

        <Avatar
          key={user?.avatar || "initials"}
          user={user}
          small={mobile}
        />


        {/* Mobile Profile Label */}

        {mobile ? (

          <span>Profile</span>

        ) : (

          !collapsed && (

            <>


              {/* Student Name and Semester */}

              <span className="min-w-0 flex-1">

                <span className="block truncate text-sm font-semibold text-white">

                  {displayName}

                </span>

                <span className="mt-0.5 block truncate text-xs text-slate-400">

                  {semester}

                </span>

              </span>


              {/* Dropdown Indicator */}

              <ChevronsUpDown
                size={17}
                className="shrink-0 text-slate-400"
              />

            </>

          )

        )}

      </button>


      {/* =====================================
          PROFILE DROPDOWN MENU
      ===================================== */}

      {open && (

        <div
          id={menuId}

          className={`
            absolute
            z-50
            max-h-[calc(100dvh-115px)]
            w-60
            max-w-[calc(100vw-24px)]
            overflow-y-auto
            rounded-2xl
            border
            border-slate-700
            bg-slate-900
            p-2
            text-slate-100
            shadow-2xl

            ${
              mobile
                ? "bottom-full right-3 mb-3"
                : collapsed
                  ? "bottom-0 left-full ml-5"
                  : "bottom-full left-0 mb-3"
            }
          `}
        >


          {/* =================================
              DROPDOWN USER INFORMATION
          ================================= */}

          <div className="mb-1 border-b border-white/10 px-3 py-3">

            <p className="truncate text-sm font-semibold text-white">

              {displayName}

            </p>

            <p className="mt-1 truncate text-xs text-slate-400">

              {user?.email || semester}

            </p>

          </div>


          {/* =================================
              MY PROFILE
          ================================= */}

          <Link
            to="/profile"
            onClick={closeMenu}
            className={menuItemStyle}
          >

            <UserRound
              size={18}
              className="text-blue-400"
            />

            My Profile

          </Link>


          {/* =================================
              ACCOUNT SECURITY
          ================================= */}

          <Link
            to="/profile#account-security"
            onClick={closeMenu}
            className={menuItemStyle}
          >

            <ShieldCheck
              size={18}
              className="text-emerald-400"
            />

            Account Security

          </Link>


          {/* =================================
              LOGOUT BUTTON
          ================================= */}

          <button
            type="button"
            disabled={busy}

            onClick={() => {
              closeMenu();

              onLogout();
            }}

            className={`
              ${menuItemStyle}
              text-red-300
              disabled:cursor-not-allowed
              disabled:opacity-50
            `}
          >

            <LogOut size={18} />

            Log Out

          </button>

        </div>

      )}

    </div>

  );
}


/* =========================================
   MAIN SIDEBAR COMPONENT
========================================= */

export default function Sidebar({
  profile,
  busy = false,
  onLogout,
}) {

  const location = useLocation();

  const navigate = useNavigate();

  const logoutDialog = useRef(null);


  /* =========================================
     SIDEBAR STATES
  ========================================= */

  const [collapsed, setCollapsed] =
    useState(getSavedSidebarState);

  const [tooltip, setTooltip] =
    useState(null);

  const [student, setStudent] =
    useState(null);


  /* =========================================
     CURRENT PAGE INFORMATION
  ========================================= */

  const onProfilePage =
    location.pathname.replace(/\/$/, "") ===
    "/profile";

  const profileReady = Boolean(profile);


  /* =========================================
     FETCH STUDENT PROFILE
  ========================================= */

  useEffect(() => {

    // Profile.jsx already retrieves this data.

    if (onProfilePage) return;

    const controller = new AbortController();

    const fetchStudent = async () => {
      try {

        const response = await api.get(
          "/auth/me",
          {
            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) {
          return;
        }

        setStudent(response.data);

      } catch {
        if (controller.signal.aborted) {
          return;
        }

        setStudent(null);
      }
    };

    fetchStudent();

    return () => controller.abort();

  }, [onProfilePage]);


  /* =========================================
     ACCOUNT SECURITY NAVIGATION
  ========================================= */

  useEffect(() => {
    if (!onProfilePage || !profileReady) {
      return;
    }

    if (
      location.hash === "#account-security"
    ) {

      const securityCard =
        document.getElementById(
          "account-security"
        );

      securityCard?.focus({
        preventScroll: true,
      });

      securityCard?.scrollIntoView({
        block: "center",
      });

    } else if (!location.hash) {

      window.scrollTo(0, 0);

    }

  }, [
    onProfilePage,
    profileReady,
    location.hash,
    location.key,
  ]);


  /* =========================================
     ACCOUNT MENU CONFIGURATION
  ========================================= */

  const accountProps = {

    user: onProfilePage
      ? profile
      : student,

    active: onProfilePage,

    busy,

    onLogout:
      onLogout ||
      (() => logoutDialog.current?.showModal()),

  };


  /* =========================================
     CHECK ACTIVE NAVIGATION ITEM
  ========================================= */

  function isActive(path) {
    const currentPath = location.pathname;

    if (currentPath === path) {
      return true;
    }

    if (currentPath.startsWith(`${path}/`)) {
      return true;
    }

    if (
      path === "/dashboard" &&
      currentPath.startsWith("/document/")
    ) {
      return true;
    }

    return false;
  }


  /* =========================================
     TOGGLE SIDEBAR
  ========================================= */

  function toggleSidebar() {
    const nextState = !collapsed;

    setCollapsed(nextState);

    setTooltip(null);

    try {

      localStorage.setItem(
        STORAGE_KEY,
        String(nextState)
      );

    } catch {
      // Sidebar still works without browser storage.
    }
  }


  /* =========================================
     SHOW COLLAPSED SIDEBAR TOOLTIP
  ========================================= */

  function showTooltip(event, label) {
    if (!collapsed) return;

    const rect =
      event.currentTarget.getBoundingClientRect();

    setTooltip({

      label,

      top: rect.top + rect.height / 2,

    });
  }


  /* =========================================
     HIDE TOOLTIP
  ========================================= */

  function hideTooltip() {
    setTooltip(null);
  }


  /* =========================================
     LOGOUT FUNCTION
  ========================================= */

  function handleLogout() {
    localStorage.removeItem("token");

    navigate("/", {
      replace: true,
    });
  }


  /* =========================================
     COLLAPSE BUTTON CONFIGURATION
  ========================================= */

  const ToggleIcon = collapsed
    ? PanelLeftOpen
    : PanelLeftClose;

  const toggleLabel = collapsed
    ? "Expand sidebar"
    : "Collapse sidebar";


  /* =========================================
     MAIN SIDEBAR LAYOUT
  ========================================= */

  return (
    <>


      {/* =========================================
          DESKTOP SIDEBAR
      ========================================= */}

      <aside
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            hideTooltip();
          }
        }}

        className={`
          sticky
          top-0
          z-30
          hidden
          h-[clamp(520px,90dvh,720px)]
          max-h-[calc(100dvh-1rem)]
          shrink-0
          self-start
          flex-col
          rounded-br-3xl
          border-r
          border-slate-800
          bg-linear-to-b
          from-[#111e36]
          to-[#0b1222]
          text-white
          shadow-xl
          shadow-slate-900/15
          transition-[width]
          duration-300
          ease-in-out
          motion-reduce:transition-none
          md:flex

          ${
            collapsed
              ? "w-20"
              : "w-[272px]"
          }
        `}
      >


        {/* =====================================
            SIDEBAR HEADER
        ===================================== */}

        <header
          className={`
            flex
            shrink-0
            items-center
            gap-3
            overflow-hidden
            border-b
            border-white/10
            py-5

            ${
              collapsed
                ? "flex-col px-2"
                : "justify-between px-4"
            }
          `}
        >


          {/* =================================
              NERDBOOK AI LOGO
          ================================= */}

          <Link
            to="/dashboard"
            aria-label="NerdBook AI documents"
            className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-blue-300"
          >


            {/* Logo Icon */}

            <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-950/50">

              <BookOpen
                size={23}
                strokeWidth={2}
              />

              <Sparkles
                size={14}
                className="absolute -right-1 -top-1 text-amber-300"
              />

            </span>


            {/* Application Name */}

            {!collapsed && (

              <span className="whitespace-nowrap text-xl font-bold tracking-tight">

                NerdBook{" "}

                <span className="text-blue-400">
                  AI
                </span>

              </span>

            )}

          </Link>


          {/* =================================
              COLLAPSE / EXPAND BUTTON
          ================================= */}

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={!collapsed}
            aria-controls="desktop-navigation"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-300 transition-colors duration-200 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-300"
          >

            <ToggleIcon
              size={20}
              strokeWidth={1.8}
            />

          </button>

        </header>


        {/* =====================================
            DESKTOP NAVIGATION
        ===================================== */}

        <nav
          id="desktop-navigation"
          aria-label="Main navigation"
          onScroll={hideTooltip}
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-5"
        >


          {/* =================================
              NAVIGATION GROUPS
          ================================= */}

          {navigationGroups.map(
            (group, groupIndex) => (

              <section
                key={group.title}
                aria-label={group.title}

                className={
                  groupIndex > 0
                    ? "mt-5 border-t border-white/10 pt-5"
                    : ""
                }
              >


                {/* Group Heading */}

                {!collapsed && (

                  <h2 className="mb-3 whitespace-nowrap px-3 text-[11px] font-semibold uppercase tracking-[0.15em] text-slate-400">

                    {group.title}

                  </h2>

                )}


                {/* Navigation Items */}

                <div className="space-y-2">

                  {group.items.map((item) => {

                    const Icon = item.icon;

                    const active = isActive(
                      item.path
                    );

                    return (

                      <Link
                        key={item.path}
                        to={item.path}
                        aria-label={item.label}

                        aria-current={
                          active
                            ? "page"
                            : undefined
                        }

                        onMouseEnter={(event) =>
                          showTooltip(
                            event,
                            item.label
                          )
                        }

                        onMouseLeave={
                          hideTooltip
                        }

                        onFocus={(event) =>
                          showTooltip(
                            event,
                            item.label
                          )
                        }

                        onBlur={hideTooltip}

                        onClick={hideTooltip}

                        className={`
                          group
                          relative
                          flex
                          h-12
                          items-center
                          gap-3
                          rounded-xl
                          text-sm
                          font-medium
                          transition-colors
                          duration-200
                          focus-visible:outline-2
                          focus-visible:outline-blue-300

                          ${
                            collapsed
                              ? "justify-center"
                              : "px-4"
                          }

                          ${
                            active
                              ? `
                                bg-linear-to-r
                                from-blue-600
                                to-indigo-600
                                text-white
                                shadow-md
                                shadow-blue-950/40
                              `
                              : `
                                text-slate-300
                                hover:bg-white/10
                                hover:text-white
                              `
                          }
                        `}
                      >


                        {/* Active Indicator */}

                        {active && (

                          <span
                            aria-hidden="true"
                            className="absolute left-0 h-5 w-1 rounded-r-full bg-blue-200"
                          />

                        )}


                        {/* Navigation Icon */}

                        <Icon
                          size={21}
                          strokeWidth={1.8}

                          className={`
                            shrink-0
                            transition-colors
                            duration-200

                            ${
                              active
                                ? "text-white"
                                : "text-slate-400 group-hover:text-blue-300"
                            }
                          `}
                        />


                        {/* Navigation Label */}

                        {!collapsed && (

                          <span className="whitespace-nowrap">

                            {item.label}

                          </span>

                        )}

                      </Link>

                    );
                  })}

                </div>

              </section>

            )
          )}

        </nav>


        {/* =====================================
            STUDENT PROFILE CARD
        ===================================== */}

        <footer className="shrink-0 rounded-br-3xl border-t border-white/10 p-3">

          <AccountMenu
            {...accountProps}
            collapsed={collapsed}
          />

        </footer>


        {/* =====================================
            COLLAPSED SIDEBAR TOOLTIP
        ===================================== */}

        {collapsed && tooltip && (

          <div
            aria-hidden="true"

            style={{
              top: tooltip.top,
            }}

            className="pointer-events-none fixed left-[88px] -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white shadow-lg"
          >

            {tooltip.label}

          </div>

        )}

      </aside>


      {/* =========================================
          MOBILE BOTTOM NAVIGATION
      ========================================= */}

      <nav
        aria-label="Mobile navigation"

        className="
          fixed
          inset-x-0
          bottom-0
          z-40
          grid
          grid-cols-5
          border-t
          border-slate-700
          bg-slate-900
          pt-1.5
          pb-[max(0.375rem,env(safe-area-inset-bottom))]
          text-white
          md:hidden
        "
      >


        {/* Mobile Navigation Items */}

        {mobileItems.map((item) => {
          const Icon = item.icon;

          const active = isActive(
            item.path
          );

          return (

            <Link
              key={item.path}
              to={item.path}
              aria-label={item.label}

              aria-current={
                active
                  ? "page"
                  : undefined
              }

              className={`
                flex
                min-h-14
                flex-col
                items-center
                justify-center
                gap-1
                rounded-lg
                text-[10px]
                font-medium
                transition-colors
                duration-200
                focus-visible:outline-2
                focus-visible:outline-blue-300
                min-[375px]:text-xs

                ${
                  active
                    ? "text-blue-300"
                    : "text-slate-300"
                }
              `}
            >


              {/* Mobile Icon */}

              <span
                className={`
                  grid
                  h-8
                  w-11
                  place-items-center
                  rounded-xl
                  transition-colors
                  duration-200

                  ${
                    active
                      ? "bg-blue-600 text-white"
                      : ""
                  }
                `}
              >

                <Icon
                  size={20}
                  strokeWidth={1.9}
                />

              </span>


              {/* Mobile Label */}

              <span>

                {item.short || item.label}

              </span>

            </Link>

          );
        })}


        {/* =====================================
            MOBILE PROFILE AVATAR
        ===================================== */}

        <AccountMenu
          {...accountProps}
          mobile
        />

      </nav>


      {/* =========================================
          LOGOUT CONFIRMATION MODAL
      ========================================= */}

      {!onLogout && (

        <dialog
          ref={logoutDialog}
          aria-labelledby="sidebar-logout-title"
          aria-describedby="sidebar-logout-description"
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm"
        >

          <div className="p-6 md:p-8">


            {/* Logout Icon */}

            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50">

              <LogOut
                size={30}
                className="text-red-500"
              />

            </div>


            {/* Modal Content */}

            <div className="text-center">

              <h2
                id="sidebar-logout-title"
                className="text-xl font-bold text-slate-900"
              >

                Log out of NerdBook AI?

              </h2>

              <p
                id="sidebar-logout-description"
                className="mt-3 text-sm leading-6 text-slate-500"
              >

                Are you sure you want to log out
                of your account? You will need
                to sign in again to access your
                study materials.

              </p>

            </div>


            {/* Modal Actions */}

            <div className="mt-7 flex gap-3">


              {/* Cancel Button */}

              <button
                type="button"

                onClick={() =>
                  logoutDialog.current?.close()
                }

                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >

                Cancel

              </button>


              {/* Confirm Logout */}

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

      )}

    </>
  );
}