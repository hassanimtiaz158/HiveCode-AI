import { useEffect, useState } from "react";
import { CheckCircle2, Clock, MapPin, Rocket, Search, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { AppLayout } from "../components/site/AppLayout";
import { formatCents } from "../components/ui/StatusBadge";
import { useWorkspace } from "../store/workspace";

export function DevelopersDirectory() {
  const developers = useWorkspace((state) => state.developers);
  const loadDevelopers = useWorkspace((state) => state.loadDevelopers);
  const loading = useWorkspace((state) => state.loading.developers);

  const [query, setQuery] = useState("");
  const [skillFilter, setSkillFilter] = useState("all");

  useEffect(() => {
    loadDevelopers().catch(() => {});
  }, [loadDevelopers]);

  const allSkills = Array.from(
    new Set(developers.flatMap((d) => d.developer_profile?.skills || [])),
  );

  const filtered = developers.filter((dev) => {
    const profile = dev.developer_profile || {};
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      dev.full_name.toLowerCase().includes(q) ||
      (profile.title || "").toLowerCase().includes(q) ||
      (profile.location || "").toLowerCase().includes(q);
    const matchesSkill =
      skillFilter === "all" || (profile.skills || []).includes(skillFilter);
    return matchesQuery && matchesSkill;
  });

  return (
    <AppLayout
      actions={
        <Link className="btn-primary w-auto px-5 text-sm" to="/deploy/request">
          <Rocket className="h-4 w-4" /> New Deployment Request
        </Link>
      }
      subtitle="Select a vetted freelance deployment engineer to wire your custom domain, SSL certificates, and production hosting."
      title="Deployment Engineers Marketplace"
    >
      {/* Search & Skill Filter */}
      <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-navy-900/60 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Search developers"
            className="auth-field pl-10"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by engineer name, specialty, or city..."
            value={query}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
              skillFilter === "all"
                ? "bg-brand-indigo text-white"
                : "border border-white/10 bg-white/[0.02] text-slate-400 hover:text-white"
            }`}
            onClick={() => setSkillFilter("all")}
            type="button"
          >
            All Specialties
          </button>
          {allSkills.map((skill) => (
            <button
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                skillFilter === skill
                  ? "bg-brand-indigo text-white"
                  : "border border-white/10 bg-white/[0.02] text-slate-400 hover:text-white"
              }`}
              key={skill}
              onClick={() => setSkillFilter(skill)}
              type="button"
            >
              {skill}
            </button>
          ))}
        </div>
      </div>

      {/* Developer Cards */}
      {loading && developers.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-navy-900/50 p-10 text-center text-sm text-slate-400">
          Loading registered developers from backend...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-navy-900/50 p-10 text-center text-sm text-slate-400">
          {developers.length === 0
            ? "No registered developer accounts exist yet. Sign up with a Developer role to appear here."
            : "No developers match your current search or specialty filter."}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((dev) => {
          const profile = dev.developer_profile || {};
          return (
            <article
              className="flex flex-col justify-between rounded-3xl border border-white/10 bg-navy-900/75 p-6 shadow-card transition hover:border-brand-indigo/40"
              key={dev.id}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gradient text-base font-bold text-white shadow-glow">
                      {dev.full_name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-base font-bold text-white">{dev.full_name}</h2>
                        <CheckCircle2 className="h-4 w-4 text-brand-cyan" />
                      </div>
                      <p className="text-xs text-slate-400">{profile.title}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                    <Star className="h-3.5 w-3.5 fill-amber-300" /> {profile.rating}
                  </span>
                  <span>{profile.completed_deployments} live launches</span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <MapPin className="h-3.5 w-3.5" /> {profile.location}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-300">{profile.bio}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(profile.skills || []).map((skill) => (
                    <span
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300"
                      key={skill}
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="mb-4 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-brand-cyan" /> Avg {profile.avg_turnaround}
                  </span>
                  <span className="font-semibold text-white">
                    Typical Quote: {formatCents(profile.typical_quote_cents)}
                  </span>
                </div>

                <Link
                  className="btn-primary text-xs"
                  to={`/deploy/request?developerId=${dev.id}`}
                >
                  <Rocket className="h-4 w-4" /> Request Deployment
                </Link>
              </div>
            </article>
          );
        })}
        </div>
      )}
    </AppLayout>
  );
}
