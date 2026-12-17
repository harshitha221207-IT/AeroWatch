
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to sign in.");
      }

      router.push("/dashboard");
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#090B14] text-[#F4F2FF] lg:grid lg:grid-cols-[1.12fr_0.88fr]">

      {/* BACKGROUND DETAILS */}
      <div className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "linear-gradient(rgba(139,124,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(139,124,255,0.045) 1px, transparent 1px)",
          backgroundSize: "42px 42px",
        }}
      />

      {/* LEFT: CONTROL TOWER */}
      <section className="relative flex min-h-[760px] flex-col justify-between overflow-hidden border-b border-[#282A3B] px-7 py-8 sm:px-12 lg:min-h-screen lg:border-b-0 lg:border-r lg:px-16 lg:py-11">

        {/* Ambient glow */}
        <div className="pointer-events-none absolute -left-40 top-1/4 h-96 w-96 rounded-full bg-[#6654D9]/10 blur-[100px]" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-[#C7F36B]/5 blur-[110px]" />

        {/* BRAND */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#8B7CFF]/40 bg-[#8B7CFF]/10">
              <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7">
                <path
                  d="M3 13L21 5L14 22L11 14L3 13Z"
                  stroke="#A99EFF"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M11 14L21 5"
                  stroke="#A99EFF"
                  strokeWidth="1.5"
                />
              </svg>
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-[0.19em]">
                AEROWATCH
              </h1>
              <p className="mt-1 text-[9px] tracking-[0.25em] text-[#777D93]">
                AIRPORT OPERATIONS SYSTEM
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-[#34394C] px-3 py-2 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B] shadow-[0_0_8px_#C7F36B]" />
            <span className="text-[9px] font-semibold tracking-[0.15em] text-[#A3A3B8]">
              SECURE NETWORK
            </span>
          </div>
        </div>

        {/* HERO */}
        <div className="relative z-10 my-16 max-w-2xl lg:my-10">

          <div className="mb-7 flex items-center gap-3">
            <span className="h-px w-8 bg-[#8B7CFF]" />
            <span className="text-[10px] font-bold tracking-[0.23em] text-[#A99EFF]">
              AIRPORT OPERATIONS / CONTROL TOWER
            </span>
          </div>

          <h2 className="text-5xl font-semibold leading-[1.12] tracking-[-0.045em] sm:text-6xl xl:text-7xl">
            The airport
            <br />
            never stands
            <br />
            <span className="text-[#A99EFF]">still.</span>
          </h2>

          <p className="mt-7 max-w-md text-sm leading-7 text-[#A3A3B8] sm:text-base">
            One command centre. Every flight, gate and incident
            brought together in a single operational view.
          </p>

          {/* RUNWAY ILLUSTRATION */}
          <div className="relative mt-14 h-56 max-w-xl overflow-hidden rounded-2xl border border-[#34394C] bg-[#101321] sm:h-64">

            {/* Runway glow */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#8B7CFF]/10 via-transparent to-[#C7F36B]/5" />

            <div className="absolute left-5 top-5 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B]" />
              <span className="text-[9px] font-bold tracking-[0.17em] text-[#A3A3B8]">
                RUNWAY VISUALIZATION
              </span>
            </div>

            {/* Runway body */}
            <div className="absolute bottom-0 left-1/2 h-[72%] w-28 -translate-x-1/2 overflow-hidden border-x border-[#55536F]/50 bg-[#1A1D2B] sm:w-36">
              <div className="absolute inset-x-0 top-0 h-full bg-gradient-to-b from-[#8B7CFF]/10 to-transparent" />

              <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,#B9B2FF_0px,#B9B2FF_13px,transparent_13px,transparent_27px)] opacity-70" />

              <div className="absolute left-2 top-4 h-2 w-1 rounded-full bg-[#C7F36B] shadow-[0_0_8px_#C7F36B]" />
              <div className="absolute right-2 top-4 h-2 w-1 rounded-full bg-[#C7F36B] shadow-[0_0_8px_#C7F36B]" />

              <div className="absolute bottom-4 left-2 h-2 w-1 rounded-full bg-[#C7F36B] shadow-[0_0_8px_#C7F36B]" />
              <div className="absolute bottom-4 right-2 h-2 w-1 rounded-full bg-[#C7F36B] shadow-[0_0_8px_#C7F36B]" />

              <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#A99EFF]/50 bg-[#17182A] shadow-[0_0_30px_rgba(139,124,255,0.22)]">
                <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6">
                  <path
                    d="M12 2L15 10L22 13L15 14L12 22L9 14L2 13L9 10L12 2Z"
                    stroke="#A99EFF"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* Side markers */}
            <div className="absolute bottom-8 left-7 flex flex-col gap-5 sm:left-12">
              <span className="h-1.5 w-1.5 rounded-full bg-[#8B7CFF] shadow-[0_0_12px_#8B7CFF]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#8B7CFF]/50" />
            </div>

            <div className="absolute bottom-8 right-7 flex flex-col gap-5 sm:right-12">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B] shadow-[0_0_12px_#C7F36B]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B]/50" />
            </div>

            <div className="absolute bottom-5 left-5 text-[9px] tracking-[0.13em] text-[#777D93]">
              AIRSIDE
            </div>
            <div className="absolute bottom-5 right-5 text-[9px] tracking-[0.13em] text-[#777D93]">
              TERMINAL
            </div>
          </div>

          {/* FEATURE STRIP */}
          <div className="mt-7 grid grid-cols-3 gap-3">
            <div className="border-l-2 border-[#8B7CFF] pl-3">
              <p className="text-[10px] font-bold tracking-[0.12em] text-[#F4F2FF]">
                FLIGHTS
              </p>
              <p className="mt-1 text-[10px] text-[#777D93]">Monitoring</p>
            </div>
            <div className="border-l-2 border-[#C7F36B] pl-3">
              <p className="text-[10px] font-bold tracking-[0.12em] text-[#F4F2FF]">
                RESOURCES
              </p>
              <p className="mt-1 text-[10px] text-[#777D93]">Coordination</p>
            </div>
            <div className="border-l-2 border-[#F0A76A] pl-3">
              <p className="text-[10px] font-bold tracking-[0.12em] text-[#F4F2FF]">
                INCIDENTS
              </p>
              <p className="mt-1 text-[10px] text-[#777D93]">Response</p>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#282A3B] pt-6">
          <span className="text-[9px] font-semibold tracking-[0.17em] text-[#777D93]">
            VISIBILITY · CONTROL · PRECISION
          </span>
          <span className="font-mono text-[10px] text-[#777D93]">
            AEROWATCH / 01
          </span>
        </div>
      </section>

      {/* RIGHT: LOGIN */}
      <section className="relative z-10 flex min-h-[700px] items-center justify-center px-6 py-16 sm:px-12 lg:min-h-screen lg:px-14">

        <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-[#8B7CFF]/5 blur-[100px]" />

        <div className="relative w-full max-w-md">

          {/* LOGIN HEADING */}
          <div className="mb-10">
            <div className="mb-7 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B]" />
              <span className="text-[10px] font-bold tracking-[0.2em] text-[#C7F36B]">
                AUTHENTICATED ACCESS REQUIRED
              </span>
            </div>

            <p className="font-mono text-xs text-[#777D93]">
              CONTROL TOWER / LOGIN 001
            </p>

            <h2 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-[#F4F2FF]">
              Enter the
              <span className="text-[#A99EFF]"> tower.</span>
            </h2>

            <p className="mt-4 text-sm leading-7 text-[#A3A3B8]">
              Your airport operations workspace is waiting.
              Sign in with your authorized credentials.
            </p>
          </div>

          {/* LOGIN FORM */}
          <form onSubmit={handleLogin} className="space-y-6">

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-[10px] font-bold tracking-[0.15em] text-[#A3A3B8]"
              >
                WORK EMAIL
              </label>

              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#777D93]">
                  <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
                    <rect x="3" y="5" width="18" height="14" rx="2"
                      stroke="currentColor" strokeWidth="1.5"/>
                    <path d="M4 7L12 13L20 7"
                      stroke="currentColor" strokeWidth="1.5"/>
                  </svg>
                </span>

                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@airport.com"
                  className="h-14 w-full rounded-xl border border-[#34394C] bg-[#111522] pl-11 pr-4 text-sm text-[#F4F2FF] outline-none transition placeholder:text-[#626A80] hover:border-[#55536F] focus:border-[#8B7CFF] focus:ring-4 focus:ring-[#8B7CFF]/10"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-[10px] font-bold tracking-[0.15em] text-[#A3A3B8]"
                >
                  PASSWORD
                </label>

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-xs font-semibold text-[#A99EFF] transition hover:text-white"
                >
                  {showPassword ? "Hide password" : "Show password"}
                </button>
              </div>

              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#777D93]">
                  <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4">
                    <rect x="4" y="10" width="16" height="11" rx="2"
                      stroke="currentColor" strokeWidth="1.5"/>
                    <path d="M8 10V7a4 4 0 118 0v3"
                      stroke="currentColor" strokeWidth="1.5"/>
                  </svg>
                </span>

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-14 w-full rounded-xl border border-[#34394C] bg-[#111522] pl-11 pr-4 text-sm text-[#F4F2FF] outline-none transition placeholder:text-[#626A80] hover:border-[#55536F] focus:border-[#8B7CFF] focus:ring-4 focus:ring-[#8B7CFF]/10"
                />
              </div>
            </div>

            {/* ERROR */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            {/* SUBMIT */}
            <button
              type="submit"
              disabled={loading}
              className="group flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#8B7CFF] px-5 text-sm font-bold text-white shadow-[0_8px_30px_rgba(139,124,255,0.16)] transition hover:bg-[#9C90FF] hover:shadow-[0_8px_35px_rgba(139,124,255,0.3)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Authenticating..." : "Initialize secure access"}
              {!loading && (
                <span className="transition-transform group-hover:translate-x-1">
                  →
                </span>
              )}
            </button>
          </form>

          {/* SECURITY NOTE */}
          <div className="mt-10 border-t border-[#282A3B] pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#C7F36B]/20 bg-[#C7F36B]/5">
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5">
                  <path
                    d="M12 3L20 6V11C20 16 16.5 19.5 12 22C7.5 19.5 4 16 4 11V6L12 3Z"
                    stroke="#C7F36B"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M9 12L11 14L15 10"
                    stroke="#C7F36B"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#D8D7E8]">
                  Protected operations environment
                </p>
                <p className="mt-1 text-[10px] text-[#777D93]">
                  Authorized personnel only
                </p>
              </div>
            </div>

            <p className="mt-5 text-[10px] leading-5 text-[#626A80]">
              All access and operational activities may be recorded
              for security and audit purposes.
            </p>
          </div>

        </div>
      </section>
    </main>
  );
}
