import { Moon } from 'lucide-react';
import RecordCover from './RecordCover';
import type { Tier } from './achievementRules';
import type { Earner } from './achievements';

interface AwardDiscProps {
  tier: Tier;
  earner: Earner | null;
  size: number;
}

/**
 * A certified record: pressed in the metal of its tier and half out of the
 * sleeve of whoever earned it. Without an earner only the disc hangs.
 */
export default function AwardDisc({ tier, earner, size }: AwardDiscProps) {
  return (
    <div className="ac-disc" data-tier={tier} data-alone={earner ? undefined : true}>
      <div className={`ac-disc__metal ${tier === 'legendary' ? 'tier-shine' : ''}`.trim()} aria-hidden="true">
        {earner ? null : <Moon />}
      </div>
      {earner ? (
        <div className="ac-disc__sleeve">
          <RecordCover artist={earner.artist} title={earner.title} kind={earner.kind} size={size} decorative />
        </div>
      ) : null}
    </div>
  );
}
