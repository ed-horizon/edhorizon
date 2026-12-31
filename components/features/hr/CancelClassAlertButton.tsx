'use client'

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cancelLiveClass } from "@/app/(dashboard)/attendance/actions";

interface CancelClassAlertButtonProps {
    classId: string;
    studentName?: string | null;
    onCancelled?: (classId: string) => void;
    size?: "sm" | "default";
    className?: string;
}

export function CancelClassAlertButton({
    classId,
    studentName,
    onCancelled,
    size = "sm",
    className = "",
}: CancelClassAlertButtonProps) {
    const router = useRouter();
    const [isCancelling, setIsCancelling] = useState(false);

    const handleCancel = async () => {
        const label = studentName ? `for ${studentName}` : "session";
        if (!window.confirm(`Are you sure you want to cancel this class ${label}? This will remove the forgot attendance alert.`)) {
            return;
        }

        setIsCancelling(true);
        try {
            const res = await cancelLiveClass(classId);
            if (res.success) {
                toast.success("Class cancelled and removed from forgot attendance alerts.");
                onCancelled?.(classId);
                router.refresh();
            } else {
                toast.error(res.error || "Failed to cancel class session.");
            }
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Failed to cancel class session.");
        } finally {
            setIsCancelling(false);
        }
    };

    return (
        <Button
            type="button"
            size={size}
            variant="destructive"
            disabled={isCancelling}
            onClick={handleCancel}
            className={`bg-rose-600 hover:bg-rose-700 text-white font-bold uppercase shadow-none shrink-0 ${className}`}
        >
            {isCancelling ? (
                <>
                    <Loader2 size={12} className="animate-spin mr-1" />
                    Cancelling...
                </>
            ) : (
                "Cancel Class"
            )}
        </Button>
    );
}
