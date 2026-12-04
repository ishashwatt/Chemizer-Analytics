import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background bg-lab-grid px-6">
      <div className="text-center max-w-md rounded-md border border-border bg-card p-8 shadow-sm space-y-4">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">ERROR 404</p>
        <h1 className="font-display text-4xl font-bold text-foreground">Page not found</h1>
        <p className="text-sm text-muted-foreground">
          The route <span className="font-mono text-foreground">{location.pathname}</span> does not exist.
        </p>
        <Button onClick={() => navigate("/")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Return to Home
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
