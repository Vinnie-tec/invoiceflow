import { LoaderCircle } from "lucide-react";

type PageLoaderProps = {
  message?: string;
};

export function PageLoader({
  message = "Loading...",
}: PageLoaderProps) {
  return (
    <div className="page-loader" role="status">
      <LoaderCircle
        size={28}
        className="page-loader__spinner"
        aria-hidden="true"
      />

      <p className="page-loader__message">
        {message}
      </p>
    </div>
  );
}