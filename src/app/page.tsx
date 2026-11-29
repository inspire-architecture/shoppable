import { siteConfig } from "@/config/site";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <h1 className="text-2xl font-semibold">{siteConfig.name}</h1>
    </main>
  );
}
