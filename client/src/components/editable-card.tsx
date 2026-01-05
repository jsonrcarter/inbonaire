import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil } from "lucide-react";
import { cn } from "@/lib/utils";

interface EditableCardProps {
  title?: string;
  description?: string;
  children: React.ReactNode;
  isOwner: boolean;
  onEdit?: () => void;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
  showEditButton?: boolean;
  editButtonLabel?: string;
  "data-testid"?: string;
}

export function EditableCard({
  title,
  description,
  children,
  isOwner,
  onEdit,
  className,
  headerClassName,
  contentClassName,
  showEditButton = true,
  editButtonLabel = "Edit",
  "data-testid": testId
}: EditableCardProps) {
  const showEdit = isOwner && showEditButton && onEdit;

  return (
    <Card className={cn("relative", className)} data-testid={testId}>
      {(title || showEdit) && (
        <CardHeader className={cn("pb-3", headerClassName)}>
          <div className="flex items-center justify-between">
            <div>
              {title && <CardTitle className="text-lg">{title}</CardTitle>}
              {description && <CardDescription>{description}</CardDescription>}
            </div>
            {showEdit && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onEdit}
                className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
                data-testid={testId ? `${testId}-edit-button` : "button-edit-section"}
              >
                <Pencil className="h-4 w-4" />
                <span className="hidden sm:inline">{editButtonLabel}</span>
              </Button>
            )}
          </div>
        </CardHeader>
      )}
      <CardContent className={cn(contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}

interface EditableSectionProps {
  children: React.ReactNode;
  isOwner: boolean;
  onEdit?: () => void;
  className?: string;
  showEditButton?: boolean;
  editButtonPosition?: "top-right" | "inline";
  "data-testid"?: string;
}

export function EditableSection({
  children,
  isOwner,
  onEdit,
  className,
  showEditButton = true,
  editButtonPosition = "top-right",
  "data-testid": testId
}: EditableSectionProps) {
  const showEdit = isOwner && showEditButton && onEdit;

  if (editButtonPosition === "inline") {
    return (
      <div className={cn("group", className)} data-testid={testId}>
        <div className="flex items-start gap-2">
          <div className="flex-1">{children}</div>
          {showEdit && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onEdit}
              className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground"
              data-testid={testId ? `${testId}-edit-button` : "button-edit-inline"}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative group", className)} data-testid={testId}>
      {showEdit && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          className="absolute top-0 right-0 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-foreground z-10"
          data-testid={testId ? `${testId}-edit-button` : "button-edit-section"}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      {children}
    </div>
  );
}
