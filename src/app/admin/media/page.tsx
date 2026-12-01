import { requireAdminPage } from "@/lib/auth/admin";
import { latestBrochure } from "@/lib/db/queries/media";
import { MediaClient } from "@/components/admission/media-client";

export const dynamic = "force-dynamic";

export default async function MediaPage() {
  await requireAdminPage();
  let brochure = null;
  try {
    brochure = await latestBrochure();
  } catch (err) {
    console.error("[media]", err);
  }

  return (
    <>
      <div className="ad-top">
        <div>
          <h1>Brochure PDF</h1>
          <p>Bot seat details ke baad ye PDF bhejta hai. Nayi file upload karke replace karein.</p>
        </div>
      </div>
      <MediaClient initialBrochure={brochure ? JSON.parse(JSON.stringify(brochure)) : null} />
    </>
  );
}
