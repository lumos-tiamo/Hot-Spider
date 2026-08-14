import { StoryTimelineView } from '@/components/story/StoryTimelineView';

export default async function StoryPage({
  params,
}: {
  params: Promise<{ clusterKey: string }>;
}) {
  const { clusterKey } = await params;
  return <StoryTimelineView clusterKey={decodeURIComponent(clusterKey)} />;
}
