interface StatusBadgeProps {
    status: number | string | null;
  }
  
  export const StatusBadge = ({ status }: StatusBadgeProps) => {
    if (!status) {
      return (
        <span className="inline-flex items-center rounded-md bg-purple-50 px-2 py-1 text-xs font-medium text-purple-700 ring-1 ring-inset ring-purple-700/10">
          N/A
        </span>
      );
    }
  
    const statusCode = typeof status === 'string' ? parseInt(status, 10) : status;
  
    if (statusCode === 200) {
      return (
        <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 ring-1 ring-inset ring-blue-700/10">
          {statusCode}
        </span>
      );
    }
  
    return (
      <span className="inline-flex items-center rounded-md bg-gray-50 px-2 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-500/10">
        {statusCode}
      </span>
    );
  }; 