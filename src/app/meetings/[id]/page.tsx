import { notFound } from "next/navigation";

import MeetingDetailWorkspace from "@/components/meeting-detail-workspace";
import { toMeetingRecord } from "@/lib/meeting-record";
import { getMeetingById } from "@/lib/meeting-store";

export default async function MeetingDetailPage({ params }: { params: { id: string } }) {
  const meeting = await getMeetingById(params.id);

  if (!meeting) {
    notFound();
  }

  return <MeetingDetailWorkspace initialMeeting={toMeetingRecord(meeting)} />;
}
