import { Popover } from '@base-ui/react/popover';
import { useFloatingNotes } from '../../../components/FloatingNotes';

export function Explanation({ id, text }: { id: number; text: string }) {
  const { active, setOpen } = useFloatingNotes();
  const noteId = `explanation-${id}`;
  const label = `第 ${id} 题解析`;
  return (
    <Popover.Root open={active === noteId} onOpenChange={(open) => setOpen(noteId, open)}>
      <Popover.Trigger className="explanation-trigger" aria-label={label}>
        解析
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          className="explanation-positioner"
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={12}
        >
          <Popover.Popup className="explanation-popup" initialFocus={false} finalFocus={false}>
            <Popover.Arrow className="explanation-arrow" />
            <div className="explanation-heading">
              <Popover.Title>{label}</Popover.Title>
              <Popover.Close className="explanation-close" aria-label="关闭解析">
                ×
              </Popover.Close>
            </div>
            <Popover.Description className="explanation-text">{text}</Popover.Description>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
