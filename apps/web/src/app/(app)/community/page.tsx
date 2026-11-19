import { Users } from 'lucide-react';

export default function CommunityPage() {
  return (
    <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <Users className="size-10 text-muted-foreground" />
      <h1 className="font-heading text-xl font-semibold">
        Community - coming soon
      </h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Sharing exercises and collections, and following other members, is
        planned for a future release.
      </p>
    </div>
  );
}
