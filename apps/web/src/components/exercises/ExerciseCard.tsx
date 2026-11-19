import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { Exercise } from '@/lib/types';

export function ExerciseCard({ exercise }: { exercise: Exercise }) {
  const thumbnail = exercise.media?.[0];
  const videoId =
    thumbnail &&
    /(^|\.)youtube\.com$|^youtu\.be$/.test(new URL(thumbnail.url).hostname)
      ? getYoutubeId(thumbnail.url)
      : null;
  const tags = [
    exercise.metadata.difficulty,
    ...(exercise.metadata.muscle_groups?.slice(0, 1) ?? []),
  ].filter(Boolean);

  return (
    <Link href={`/exercises/detail?id=${exercise.id}`}>
      <Card className="h-full gap-0 overflow-hidden py-0 transition-colors hover:border-primary/50">
        <div className="relative aspect-video bg-muted">
          {videoId && (
            // eslint-disable-next-line @next/next/no-img-element -- external thumbnails, static export
            <img
              src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
              alt=""
              className="size-full object-cover"
            />
          )}
        </div>
        <CardContent className="flex flex-col gap-1.5 p-3">
          <p className="truncate font-medium">{exercise.name}</p>
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="capitalize">
                {tag}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function getYoutubeId(url: string): string {
  try {
    const u = new URL(url);
    return u.searchParams.get('v') ?? u.pathname.split('/').pop() ?? '';
  } catch {
    return '';
  }
}
