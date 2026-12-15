"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { useApiFetch } from "@/hooks/use-api";
import {
  Award, Download, Eye, FileText, Calendar, ShieldCheck, Building2, UserCheck, PenTool,
} from "lucide-react";
import { formatDate } from "@/types";
import { useI18n } from "@/lib/i18n/store";
import { normalizeUploadUrl } from "@/lib/upload-url";

interface CertificateItem {
  id: string;
  certificateNumber: string;
  courseId: string;
  courseTitle: string;
  templateTitle: string;
  templateText: string;
  organizationName: string;
  appName?: string;
  appLogoUrl?: string | null;
  universityName?: string | null;
  instructorName?: string | null;
  instructorSignatureUrl?: string | null;
  issuedAt: string;
}

export function StudentCertificates() {
  const { t } = useI18n();
  const { data, loading, error, refetch } = useApiFetch<{
    certificates: CertificateItem[];
  }>("/api/student/certificates");

  const [previewCert, setPreviewCert] = useState<CertificateItem | null>(null);
  const [brokenSignatures, setBrokenSignatures] = useState<Record<string, boolean>>({});
  const [brokenLogos, setBrokenLogos] = useState<Record<string, boolean>>({});

  useEffect(() => {
    refetch();
    const onFocus = () => refetch();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetch]);

  if (loading) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={<Award className="h-5 w-5" />}
        title={t("certificates.couldntLoad")}
        description={error}
        action={<Button onClick={() => refetch()}>{t("common.reload")}</Button>}
      />
    );
  }

  const certs = data?.certificates || [];

  if (certs.length === 0) {
    return (
      <EmptyState
        icon={<Award className="h-5 w-5" />}
        title={t("certificates.noCertificates")}
        description={t("certificates.earnFirstDesc")}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header banner */}
      <Card className="overflow-hidden border-border shadow-sm">
        <div className="relative bg-gradient-to-br from-soft-sage via-accent/[0.06] to-card">
          <div
            className="pointer-events-none absolute -end-12 -top-12 h-48 w-48 rounded-full opacity-55"
            style={{ background: "radial-gradient(circle, rgba(212,156,47,0.20), transparent 70%)" }}
          />
          <CardContent className="relative p-5 flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent shrink-0 ring-1 ring-accent/25">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-heading font-semibold text-foreground">
                {certs.length} {t("certificates.certificateEarned")}
              </p>
              <p className="text-sm text-muted-foreground mt-0.5 max-w-2xl">
                {t("certificates.eachCertificateDesc")}
              </p>
            </div>
          </CardContent>
        </div>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {certs.map((c) => {
          const appName = c.appName || c.organizationName;
          const appLogoSrc = c.appLogoUrl && !brokenLogos[c.id] ? normalizeUploadUrl(c.appLogoUrl) : null;
          const sigSrc =
            c.instructorSignatureUrl && !brokenSignatures[c.id]
              ? normalizeUploadUrl(c.instructorSignatureUrl)
              : null;

          return (
            <Card key={c.id} className="group overflow-hidden p-0 shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-1 flex flex-col">
              {/* Premium ribbon header */}
              <div className="relative h-32 bg-gradient-to-br from-[#3D5250] via-[#384C4B] to-[#2B3B3A] flex items-center justify-center overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,156,47,0.32),transparent_60%)] pointer-events-none" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(46,125,91,0.25),transparent_50%)] pointer-events-none" />
                <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "repeating-linear-gradient(135deg, transparent, transparent 10px, rgba(255,255,255,0.05) 10px, rgba(255,255,255,0.05) 20px)" }} />
                {/* App brand chip top-start */}
                <div className="absolute top-3 start-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur px-2.5 py-1 border border-white/15 max-w-[48%]">
                  {appLogoSrc ? (
                    <img
                      src={appLogoSrc}
                      alt={appName}
                      onError={() => setBrokenLogos((prev) => ({ ...prev, [c.id]: true }))}
                      className="h-4 w-4 rounded-sm object-contain bg-white p-0.5 shrink-0"
                    />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#E5B349] shrink-0" />
                  )}
                  <span className="text-[11px] font-semibold text-white truncate">{appName}</span>
                </div>
                <Award className="relative h-12 w-12 text-[#E5B349] drop-shadow-lg transition-transform duration-300 group-hover:scale-110" />
                <Badge className="absolute top-3 end-3 max-w-[44%] truncate bg-white/15 backdrop-blur text-white border border-white/20">
                  <ShieldCheck className="h-3 w-3 text-[#E5B349] shrink-0" /> <span className="truncate">{t("common.verified")}</span>
                </Badge>
                {/* Certificate icon accent */}
                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-card ring-4 ring-card shadow-md">
                  <Award className="h-6 w-6 text-accent" />
                </div>
              </div>

              <CardContent className="p-5 pt-8 space-y-3 flex-1 flex flex-col">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{c.templateTitle}</p>
                  <h3 className="font-heading text-base font-semibold text-foreground line-clamp-2 mt-1.5 min-h-[2.5rem]">
                    {c.courseTitle}
                  </h3>
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-accent shrink-0" />
                    <span>{t("certificates.issuedOn")} <strong className="font-medium text-foreground">{formatDate(c.issuedAt)}</strong></span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-accent shrink-0" />
                    <span className="truncate">{t("certificates.certificateId")}: <span className="font-mono text-foreground">{c.certificateNumber}</span></span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-accent shrink-0" />
                    <span className="truncate">{t("certificates.issuedBy")} <strong className="font-medium text-foreground">{appName}</strong></span>
                  </p>
                  {c.universityName && (
                    <p className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5 text-accent shrink-0" />
                      <span className="truncate">Institute: <strong className="font-medium text-foreground">{c.universityName}</strong></span>
                    </p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-accent shrink-0" />
                    <span className="truncate">Instructor: <strong className="font-medium text-foreground">{c.instructorName || "Authorized Instructor"}</strong></span>
                  </p>
                </div>

                {/* Instructor signature block */}
                <div className="rounded-lg border border-border bg-muted/25 px-3 py-2.5 text-center mt-auto">
                  <div className="h-11 flex items-center justify-center">
                    {sigSrc ? (
                      <img
                        src={sigSrc}
                        alt={`${c.instructorName || "Instructor"} signature`}
                        onError={() => setBrokenSignatures((prev) => ({ ...prev, [c.id]: true }))}
                        className="max-h-10 max-w-[160px] object-contain"
                      />
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] italic text-muted-foreground">
                        <PenTool className="h-3 w-3 text-accent" />
                        {c.instructorName || "Authorized Instructor"}
                      </span>
                    )}
                  </div>
                  <div className="border-t border-border/80 pt-1 mt-1">
                    <p className="text-[11px] font-medium text-foreground truncate">
                      {c.instructorName || "Authorized Instructor"}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Instructor Signature
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 pt-3 border-t border-border">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 gap-2 shadow-sm"
                    onClick={() => setPreviewCert(c)}
                  >
                    <Eye className="h-4 w-4" /> {t("certificates.view")}
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 gap-2 shadow-sm"
                    asChild
                  >
                    <a
                      href={`/api/student/certificates/${c.id}/pdf`}
                      download
                      rel="noreferrer"
                    >
                      <Download className="h-4 w-4" /> {t("certificates.pdf")}
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Preview dialog with iframe */}
      <Dialog open={!!previewCert} onOpenChange={(o) => !o && setPreviewCert(null)}>
        <DialogContent className="animate-scale-in w-[95vw] max-w-5xl h-[90vh] flex flex-col p-0 gap-0">
          <DialogHeader className="p-4 pe-10 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0 bg-gradient-to-r from-soft-sage/60 to-card text-start">
            <div className="min-w-0">
              <DialogTitle className="text-base truncate">{previewCert?.templateTitle}</DialogTitle>
              <DialogDescription className="truncate">{previewCert?.courseTitle}</DialogDescription>
            </div>
            {previewCert && (
              <Button asChild size="sm" className="gap-2 shadow-sm self-start sm:self-auto shrink-0">
                <a
                  href={`/api/student/certificates/${previewCert.id}/pdf`}
                  download
                  rel="noreferrer"
                >
                  <Download className="h-4 w-4" /> {t("certificates.downloadPdf")}
                </a>
              </Button>
            )}
          </DialogHeader>
          {previewCert && (
            <iframe
              src={`/api/student/certificates/${previewCert.id}/preview`}
              title={previewCert.templateTitle}
              className="flex-1 w-full border-0"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
