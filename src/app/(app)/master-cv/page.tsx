import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { CvThreePaneEditor } from "@/components/editor/cv-three-pane-editor";
import { getMasterCvSnapshot, listCvVersions } from "@/lib/mcp/queries";

export const dynamic = "force-dynamic";

export default async function MasterCvPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    redirect("/sign-in");
  }

  const [snapshot, versions] = await Promise.all([
    getMasterCvSnapshot(session.user.id),
    listCvVersions(session.user.id, 50),
  ]);

  return (
    <CvThreePaneEditor
      mode="master"
      initialTitle="Master CV"
      initialDocument={snapshot.document}
      initialRevision={snapshot.revision}
      allVersions={versions.map((v) => ({
        id: v.id,
        title: v.title,
        templateId: v.templateId,
      }))}
    />
  );
}
