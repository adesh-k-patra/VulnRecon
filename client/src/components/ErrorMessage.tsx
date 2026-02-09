import { AlertCircle } from "lucide-react";

interface ErrorMessageProps {
  message: string;
}

export const ErrorMessage = ({ message }: ErrorMessageProps) => {
  return (
    <div className="flex items-center justify-center min-h-[200px] text-red-500">
      <AlertCircle className="h-6 w-6 mr-2" />
      <span className="text-lg">{message}</span>
    </div>
  );
}; 