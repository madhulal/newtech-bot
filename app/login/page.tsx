import { LoginForm } from "./login-form";

const oauthProviders = [
  {
    name: "Google",
    enabled: !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
  },
  {
    name: "Microsoft",
    enabled: !!(
      process.env.AUTH_MICROSOFT_ENTRA_ID_ID &&
      process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET &&
      process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER
    ),
  },
];

export default function LoginPage() {
  const activeOauthProviders = oauthProviders.filter((p) => p.enabled);

  return (
    <main>
      <h1>NewTech Quote Aggregator — Staff Login</h1>
      <LoginForm />
      {activeOauthProviders.length > 0 && (
        <div>
          <p>Or sign in with:</p>
          {activeOauthProviders.map((p) => (
            <button key={p.name} type="button">
              {p.name}
            </button>
          ))}
        </div>
      )}
    </main>
  );
}
