import React from 'react';
import { Radio } from 'lucide-react';
import { CommonBadge, CommonCard } from '../common';
import { LiveEventEntry } from '../../types';

interface LiveEventsFeedProps {
  connected: boolean;
  events: LiveEventEntry[];
}

export const LiveEventsFeed: React.FC<LiveEventsFeedProps> = ({ connected, events }) => {
  return (
    <CommonCard
      title="Real-Time Event Stream"
      subtitle="Live network activity feed"
      actions={
        <CommonBadge variant={connected ? 'success' : 'danger'}>
          <Radio className="h-3 w-3" />
          {connected ? 'Live' : 'Offline'}
        </CommonBadge>
      }
      padding="sm"
    >
      {events.length === 0 ? (
        <p className="py-6 text-center text-xs text-text-muted">
          Listening for route, traffic, and delivery updates...
        </p>
      ) : (
        <ul className="flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="rounded-md border border-border bg-canvas px-3 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-primary">{ev.event}</span>
                <span className="text-[10px] text-text-muted tabular-nums">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="mt-1 text-text-secondary">{ev.summary}</p>
            </li>
          ))}
        </ul>
      )}
    </CommonCard>
  );
};
