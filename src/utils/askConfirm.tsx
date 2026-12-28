import { createRoot } from 'react-dom/client';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface Options {
  title?: string;
  confirmLabel?: string;
  variant?: 'danger' | 'primary';
}

/** A styled stand-in for window.confirm that resolves with the answer. */
export function askConfirm(message: string, options: Options = {}): Promise<boolean> {
  return new Promise((resolve) => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const answer = (value: boolean) => {
      root.unmount();
      host.remove();
      resolve(value);
    };
    root.render(
      <ConfirmDialog
        isOpen
        title={options.title ?? 'Are you sure?'}
        message={message}
        confirmLabel={options.confirmLabel}
        variant={options.variant}
        onConfirm={() => answer(true)}
        onCancel={() => answer(false)}
      />
    );
  });
}
