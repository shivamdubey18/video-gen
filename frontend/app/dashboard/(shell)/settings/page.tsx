"use client";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { BrandKitForm } from "@/components/brand-kit-form";

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Brand kit" description="Applied to every video you render." />
      <Card>
        <CardHeader title="Colours, font and logo" />
        <div className="p-5"><BrandKitForm /></div>
      </Card>
    </>
  );
}
