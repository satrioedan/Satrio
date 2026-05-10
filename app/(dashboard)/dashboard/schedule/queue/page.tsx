import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { QueueMonitorClient } from "./queue-monitor-client";
import { getQueueStats }   from "@/lib/queue/queues";

export const dynamic = "force-dynamic";

export default async function QueueMonitorPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const jobs = await prisma.queueJob.findMany({
    where:   { userId: user.id },
    orderBy: { createdAt: "desc" },
    take:    50,
    include: {
      scheduledPost: {
        select: { title: true, description: true, platform: true, status: true, scheduledAt: true, platformUrl: true },
      },
    },
  });

  let queueStats = null;
  try {
    queueStats = await getQueueStats();
  } catch {
    // Redis might be unavailable in dev
  }

  return (
    <div>
      <Header
        title="Queue Monitor"
        description="Real-time BullMQ job status — publishing queue, retries & notifications"
      />
      <div className="p-6">
        <QueueMonitorClient
          initialJobs={jobs.map((j) => ({
            id:              j.id,
            bullmqJobId:     j.bullmqJobId,
            queueName:       j.queueName,
            jobName:         j.jobName,
            status:          j.status as any,
            attempts:        j.attempts,
            maxAttempts:     j.maxAttempts,
            failedReason:    j.failedReason,
            scheduledPostId: j.scheduledPostId,
            processedAt:     j.processedAt?.toISOString() ?? null,
            finishedAt:      j.finishedAt?.toISOString()  ?? null,
            createdAt:       j.createdAt.toISOString(),
            scheduledPost:   j.scheduledPost
              ? {
                  title:       j.scheduledPost.title,
                  platform:    j.scheduledPost.platform,
                  status:      j.scheduledPost.status,
                  scheduledAt: j.scheduledPost.scheduledAt?.toISOString() ?? null,
                }
              : null,
          }))}
          initialStats={queueStats}
        />
      </div>
    </div>
  );
}
