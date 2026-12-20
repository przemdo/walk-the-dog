import { AppTitle } from "@/components/app-title";

export default function Home() {
  return (
    <>
      <AppTitle />
      <p className="text-muted-foreground">
        Your family&apos;s dog-walking schedule will live here.
      </p>
    </>
  );
}
