import { ButtonLink } from "../components/ui/primitives";
export default function NotFound() {
  return (
    <main className="standalone-state">
      <p className="eyebrow">404 · A different page</p>
      <h1>Let’s find your way back.</h1>
      <p>This page doesn’t exist. Your school workspace is right here.</p>
      <ButtonLink href="/dashboard">Go to overview</ButtonLink>
    </main>
  );
}
