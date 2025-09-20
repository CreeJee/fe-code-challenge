import { overlay, type OverlayAsyncControllerComponent } from "overlay-kit";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type FC,
  useId,
} from "react";
import "./Modal.css";
import { longText } from "./etc/longtext";
import clsx from "clsx";
import { tabbable } from "tabbable";
import { Portal } from "./utils/Portal";
import { FocusTrap } from "focus-trap-react";

type AllyOverlayControllerProps<
  T,
  TriggerEl extends HTMLElement
> = ComponentProps<OverlayAsyncControllerComponent<T>> & {
  triggerRef: React.Ref<TriggerEl>;
};

const useOverlay = <TriggerElement extends HTMLElement>() => {
  const triggerRef = useRef<TriggerElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  return {
    triggerRef,
    triggerProps: {
      "aria-haspopup": "dialog",
      "aria-expanded": isOpen,
    } as const,
    openAsync: <T,>(
      controller: FC<AllyOverlayControllerProps<T, TriggerElement>>
    ) =>
      overlay.openAsync<T>((overlayController) => {
        setIsOpen(true);
        return controller({
          ...overlayController,
          triggerRef,
          close(param) {
            setIsOpen(false);
            overlayController.close(param);
          },
          unmount() {
            setIsOpen(false);
            overlayController.unmount();
            requestAnimationFrame(() => {
              triggerRef.current?.focus();
            });
          },
        });
      }),
  };
};

const ModalFormPage = () => {
  const { triggerProps, triggerRef, openAsync } = useOverlay();
  return (
    <button
      {...triggerProps}
      ref={triggerRef as React.Ref<HTMLButtonElement>}
      type="button"
      onClick={async () => {
        const data = await openAsync<ModalData>(
          ({ isOpen, close, unmount }) => (
            <Modal
              isOpen={isOpen}
              onSubmit={close}
              unmount={unmount}
              title="Modal"
              description="description"
            />
          )
        );
        console.log(data?.input ?? "폼 닫음");
      }}
    >
      ModalFormPage
    </button>
  );
};

type ModalProps = {
  isOpen: boolean;
  onSubmit: (data: ModalData) => void;
  unmount: () => void;
  title: string;
  description: string;
};

type ModalData = {
  input: string;
} | null;

const Modal = ({
  isOpen,
  onSubmit,
  title,
  description,
  unmount,
}: ModalProps) => {
  const contentRef = useRef<HTMLDivElement>(null);

  const afterUnmount = () => {
    window.requestAnimationFrame(() => {
      Promise.allSettled(
        contentRef.current
          ?.getAnimations()
          .map((animation) => animation.finished) ?? []
      ).then(unmount);
    });
  };
  useEffect(() => {
    const contentElement = contentRef.current;
    if (isOpen && contentElement) {
      tabbable(contentElement, { includeContainer: true }).at(0)?.focus();
    }
  }, [isOpen]);

  const handleClose = () => {
    onSubmit(null);
    afterUnmount();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onSubmit(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onSubmit]);

  const idInput = useId();
  return (
    <Portal>
      <FocusTrap>
        <Escapable onEscape={handleClose}>
          <div
            className={`dimm ${isOpen ? "fade-in" : "fade-out"}`}
            aria-hidden="true"
            onClick={handleClose}
          />
          <div
            ref={contentRef}
            className={clsx("modal-dialog", isOpen ? "slide-in" : "slide-out")}
            aria-hidden={!isOpen}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title}
            aria-describedby={description}
          >
            <h1>{title}</h1>
            <h3>{description}</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const data = Object.fromEntries(formData);
                onSubmit({ input: data.input as string });
              }}
            >
              <section className="modal-content">
                <section>
                  <label htmlFor={idInput}>text:</label>
                  <input
                    name="input"
                    required
                    type="text"
                    placeholder="내용"
                    id={idInput}
                  />
                </section>
                <section className="long-text">{longText}</section>
              </section>
              <section className="footer">
                <button type="button" onClick={handleClose}>
                  Close
                </button>
                <button type="submit">Submit</button>
              </section>
            </form>
          </div>
        </Escapable>
      </FocusTrap>
    </Portal>
  );
};
export default ModalFormPage;

const Escapable = ({
  children,
  onEscape,
}: {
  children: React.ReactNode;
  onEscape: () => void;
}) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onEscape();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onEscape]);

  return children;
};
