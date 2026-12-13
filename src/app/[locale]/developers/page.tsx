import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { K_ANON } from "@/lib/data";
import { tDevelopers } from "@/lib/messages/developers";
import { listEndpoints, listSchemas } from "@/lib/openapi";

export const dynamic = "force-dynamic";

const API_RATE_MAX = 120; // keep in step with src/lib/api.ts

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? { title: tDevelopers(locale)("title"), description: tDevelopers(locale)("lede") } : {};
}

async function siteUrl(): Promise<string> {
  const env = process.env.SITE_URL?.replace(/\/+$/, "");
  if (env) return env;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"}`;
}

function Code({ children }: { children: string }) {
  return (
    <pre dir="ltr" tabIndex={0} className="overflow-x-auto rounded-[2px] border border-line bg-night-2 p-3 text-left text-[0.85rem] leading-relaxed text-ink">
      <code>{children}</code>
    </pre>
  );
}

export default async function DevelopersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = tDevelopers(locale);
  const base = await siteUrl();
  const api = `${base}/api/v1`;
  const endpoints = listEndpoints();
  const schemas = listSchemas();
  const namesIncluded = process.env.OPEN_DATA_INCLUDE_NAMES === "true";

  const downloads: [string, string][] = [
    ["/api/v1/export/martyrs.csv", t("dlMartyrsCsv")],
    ["/api/v1/export/martyrs.json", t("dlMartyrsJson")],
    ["/api/v1/export/martyrs.geojson", t("dlMartyrsGeo")],
    ["/api/v1/export/monuments.csv", t("dlMonuments")],
    ["/api/v1/openapi.json", t("dlOpenApi")],
  ];
  const examples: [string, string][] = [
    [t("ex1"), `curl "${api}/martyrs?q=wassim+tlili"`],
    [t("ex2"), `curl "${api}/martyrs?region=kasserine&from=2011-01-08&to=2011-01-10&sort=date"`],
    [t("ex3"), `curl "${api}/martyrs/ATH-0017"`],
    [t("ex4"), `curl "${api}/stats"`],
  ];

  return (
    <div className="page py-12 md:py-16">
      <header className="max-w-3xl">
        <p className="eyebrow">{t("eyebrow")}</p>
        <h1 className="display mt-2 text-4xl md:text-5xl">{t("title")}</h1>
        <p className="lede mt-4">{t("lede")}</p>
        {process.env.DEMO_MODE !== "false" && (
          <p role="note" className="mt-5 border-s-4 border-danger bg-[color-mix(in_srgb,var(--color-danger)_7%,var(--color-panel))] px-4 py-3 text-[0.95rem] leading-relaxed text-ink-2">{t("demoNote")}</p>
        )}
      </header>

      <section aria-labelledby="what" className="mt-12 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="card p-6">
          <h2 id="what" className="display text-2xl">{t("whatTitle")}</h2>
          <ul className="prose-quiet mt-4 grid list-disc gap-2 ps-5">
            <li>{t("what1")}</li>
            <li>{t("what2")}</li>
            <li>{t("what3")}{namesIncluded ? ` ${t("namesOn")}` : ""}</li>
            <li>{t("what4", { k: K_ANON })}</li>
          </ul>
          <h3 className="mt-6 font-semibold text-ink">{t("sourceTitle")}</h3>
          <p className="mt-1 text-ink-2">{t("sourceBody")}</p>
        </div>
        <div className="card p-6">
          <h2 className="display text-2xl">{t("downloadTitle")}</h2>
          <div className="mt-4 grid gap-2">
            {downloads.map(([href, label]) => (
              <a key={href} href={href} className="btn btn-ghost justify-between" download={href.endsWith("openapi.json") ? undefined : true}>
                <span>{label}</span>
                <span aria-hidden>↓</span>
              </a>
            ))}
          </div>
          <p className="hint mt-3">{t("csvHint")}</p>
        </div>
      </section>

      <section aria-labelledby="api" className="mt-14">
        <h2 id="api" className="display text-3xl">{t("apiTitle")}</h2>
        <p className="mt-3 text-ink-2">{t("apiIntro")}</p>
        <div className="mt-2 max-w-2xl"><Code>{api}</Code></div>
        <p className="mt-3 max-w-3xl text-ink-2">{t("apiRules", { n: API_RATE_MAX })}</p>

        <h3 className="display mt-8 text-2xl">{t("examplesTitle")}</h3>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {examples.map(([label, cmd]) => (
            <div key={cmd}>
              <p className="mb-1 text-[0.95rem] font-semibold text-ink-2">{label}</p>
              <Code>{cmd}</Code>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="endpoints" className="mt-14">
        <h2 id="endpoints" className="display text-3xl">{t("endpointsTitle")}</h2>
        {locale !== "en" && <p className="hint mt-2">{t("technicalNote")}</p>}
        <div className="mt-5 grid gap-4">
          {endpoints.map((e) => (
            <article key={e.path} className="card p-5">
              <div className="flex flex-wrap items-center gap-2" dir="ltr">
                <span className="chip chip-flame font-semibold">GET</span>
                <code className="text-[0.95rem] font-semibold text-ink">/api/v1{e.path}</code>
                <span className="chip">{e.tag}</span>
              </div>
              <div lang="en" dir="ltr" className="text-left">
                <p className="mt-2 text-ink-2">{e.summary}</p>
                {e.description && <p className="mt-1 text-[0.92rem] text-mute">{e.description}</p>}
              </div>
              {e.params.length === 0 ? (
                <p className="hint mt-2">{t("noParams")}</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[34rem] text-[0.9rem]">
                    <caption className="sr-only">{t("params")} — {e.path}</caption>
                    <thead>
                      <tr className="border-b border-line text-start text-mute">
                        <th scope="col" className="py-1.5 pe-3 text-start font-semibold">{t("param")}</th>
                        <th scope="col" className="py-1.5 pe-3 text-start font-semibold">{t("type")}</th>
                        <th scope="col" className="py-1.5 pe-3 text-start font-semibold">{t("description")}</th>
                        <th scope="col" className="py-1.5 text-start font-semibold">{t("example")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {e.params.map((p) => (
                        <tr key={p.name} className="border-b border-line/60 align-top last:border-0">
                          <th scope="row" className="py-1.5 pe-3 text-start font-normal"><code dir="ltr">{p.name}</code></th>
                          <td className="py-1.5 pe-3 text-mute"><span dir="ltr">{p.type}</span></td>
                          <td className="py-1.5 pe-3 text-ink-2" lang="en" dir="ltr">{p.description}</td>
                          <td className="py-1.5 text-mute">{p.example && <code dir="ltr">{p.example}</code>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="schemas" className="mt-14">
        <h2 id="schemas" className="display text-3xl">{t("schemasTitle")}</h2>
        <div className="mt-5 grid gap-3">
          {schemas.map((s) => (
            <details key={s.name} className="card p-4">
              <summary className="cursor-pointer font-semibold text-ink"><code dir="ltr">{s.name}</code></summary>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[30rem] text-[0.9rem]">
                  <caption className="sr-only">{s.name}</caption>
                  <thead>
                    <tr className="border-b border-line text-mute">
                      <th scope="col" className="py-1.5 pe-3 text-start font-semibold">{t("field")}</th>
                      <th scope="col" className="py-1.5 pe-3 text-start font-semibold">{t("type")}</th>
                      <th scope="col" className="py-1.5 text-start font-semibold">{t("description")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.fields.map((f) => (
                      <tr key={f.name} className="border-b border-line/60 align-top last:border-0">
                        <th scope="row" className="py-1.5 pe-3 text-start font-normal"><code dir="ltr">{f.name}</code></th>
                        <td className="py-1.5 pe-3 text-mute"><span dir="ltr">{f.type}</span></td>
                        <td className="py-1.5 text-ink-2" lang="en" dir="ltr">{f.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="display text-2xl">{t("licenceTitle")} <span className="chip chip-flame align-middle text-[0.75rem]">{t("proposal")}</span></h2>
          <p className="mt-3 text-ink-2">{t("licenceBody")}</p>
        </div>
        <div className="card p-6">
          <h2 className="display text-2xl">{t("citeTitle")}</h2>
          <p className="mt-3 text-ink-2">{t("citeBody")}</p>
          <p className="mt-3 rounded-[2px] border border-line bg-night-2 p-3 text-[0.95rem] text-ink">{t("citeExample", { url: base })}</p>
        </div>
      </section>
    </div>
  );
}
