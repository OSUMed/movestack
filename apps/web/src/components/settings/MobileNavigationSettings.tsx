'use client';

import { NAV_ITEMS } from '@/components/layout/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DEFAULT_MOBILE_NAV,
  MAX_MOBILE_NAV,
  useMobileNavStore,
} from '@/stores/mobileNavStore';

export function MobileNavigationSettings() {
  const { hrefs, setHrefs } = useMobileNavStore();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Mobile bottom navigation</CardTitle>
        <p className="text-sm text-muted-foreground">
          Choose up to five shortcuts, or turn them all off. Every screen is
          always available in the menu. Saved on this device.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {hrefs.length} of {MAX_MOBILE_NAV} selected
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const checked = hrefs.includes(href);
            return (
              <label
                key={href}
                className="flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 has-checked:border-primary/40 has-checked:bg-primary/5 has-disabled:opacity-50"
              >
                <Icon className="size-4 text-muted-foreground" />
                <span className="flex-1 text-sm">{label}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && hrefs.length >= MAX_MOBILE_NAV}
                  onChange={() =>
                    setHrefs(
                      checked
                        ? hrefs.filter((value) => value !== href)
                        : [...hrefs, href],
                    )
                  }
                  className="size-4 accent-primary"
                />
              </label>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setHrefs([])}>
            Hide all
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHrefs([...DEFAULT_MOBILE_NAV])}
          >
            Restore defaults
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
