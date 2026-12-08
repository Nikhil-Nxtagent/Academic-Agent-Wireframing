import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useStore } from "@/data/mockStore";
import { useState } from "react";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Settings" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { currentUser } = useStore();
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [emailNotif, setEmailNotif] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <PageHeader title="Settings" subtitle="Profile and notification preferences" />
      <div className="space-y-4">
        <SectionCard title="Profile">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <Label>Email</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label>Role</Label>
              <Input value={currentUser.role} disabled className="capitalize" />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button>Save profile</Button>
          </div>
        </SectionCard>

        <SectionCard title="Notifications">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">Email notifications</div>
                <div className="text-xs text-muted-foreground">Get notified about at-risk students and submissions.</div>
              </div>
              <Switch checked={emailNotif} onCheckedChange={setEmailNotif} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium">Weekly digest</div>
                <div className="text-xs text-muted-foreground">A Monday summary of class performance.</div>
              </div>
              <Switch checked={weeklyDigest} onCheckedChange={setWeeklyDigest} />
            </div>
          </div>
        </SectionCard>

        {currentUser.role !== "faculty" && (
          <SectionCard title="Policies">
            <p className="text-sm text-muted-foreground">
              Policy configuration (passing thresholds, attendance rules, grading scales) — coming up.
            </p>
          </SectionCard>
        )}
      </div>
    </div>
  );
}
