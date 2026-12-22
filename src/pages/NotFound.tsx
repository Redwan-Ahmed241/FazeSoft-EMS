import { Link, useRouteError, isRouteErrorResponse } from "react-router";
import { useAuth } from "../context/AuthContext";
import { BrandMark } from "../components/common/BrandMark";
import { usePageTitle } from "../utils/usePageTitle";

/** 404 page, also used as the route error screen. */
export function NotFound() {
  const error = useRouteError() as unknown;
  const { isAuthenticated } = useAuth();
  const notFound = !error || (isRouteErrorResponse(error) && error.status === 404);
  usePageTitle(notFound ? "Page not found" : "Something went wrong");

  return (
    <main className="notfound">
      <BrandMark />
      <h1>{notFound ? "This page does not exist" : "Something went wrong"}</h1>
      <p>
        {notFound
          ? "The link may be old or mistyped."
          : "The page failed to load. Reloading usually fixes it."}
      </p>
      <div className="notfound__actions">
        {!notFound && (
          <button type="button" onClick={() => window.location.reload()}>
            Reload
          </button>
        )}
        <Link to={isAuthenticated ? "/dashboard" : "/login"}>
          {isAuthenticated ? "Back to dashboard" : "Go to sign in"}
        </Link>
      </div>
    </main>
  );
}
