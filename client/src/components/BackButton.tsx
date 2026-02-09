import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";

interface BackButtonProps {
    className?: string;
  }

const BackButton = ({ className }: BackButtonProps) => {
      const navigate = useNavigate();
      const [canGoBack, setCanGoBack] = useState<boolean>(true)

    useEffect(() => {
        const checkHistory = () => {
            setCanGoBack(window.history.state !== null && window.history.length > 1)
        }
        checkHistory()

        window.addEventListener("popstate", checkHistory)
        return () => window.removeEventListener("popstate", checkHistory)
    }, []);

  
    return (
        <div className={`absolute top-2 left-2 ${className}`}>
            <Button 
                variant="ghost" 
                onClick={() => navigate(-1)}
                disabled={!canGoBack}
                className={`flex items-center transition-opacity ${
                    !canGoBack ? "opacity-50 cursor-not-allowed" : ""
                 }`}
            >
                <ArrowLeft className="mr-1 h-4 w-4" />
            </Button>
        </div>
    );
};

export default BackButton;

