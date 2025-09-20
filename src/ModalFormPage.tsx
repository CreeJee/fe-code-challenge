import { overlay, type OverlayAsyncControllerComponent } from "overlay-kit";
import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type FC,
  useId,
  useCallback,
} from "react";
import "./Modal.css";
import { longText } from "./etc/longtext";
import clsx from "clsx";
import { tabbable } from "tabbable";
import { Portal } from "./utils/Portal";
import { FocusScope } from "react-aria";

type AllyOverlayControllerProps<
  T,
  TriggerEl extends HTMLElement
> = ComponentProps<OverlayAsyncControllerComponent<T>> & {
  triggerRef: React.RefObject<TriggerEl>;
};

const useOverlay = <TriggerElement extends HTMLElement>() => {
  const triggerRef = useRef<TriggerElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  return {
    triggerRef,
    triggerProps: {
      "aria-haspopup": "dialog",
      "aria-expanded": isOpen,
    } as const,
    openAsync: <T,>(
      controller: FC<AllyOverlayControllerProps<T, TriggerElement>>
    ) => {
      const overridedController: OverlayAsyncControllerComponent<T> = (
        overlayController
      ) => {
        // biome-ignore lint/correctness/useHookAtTopLevel: Controller는 컴포넌트가 맞음
        // useEffect(() => {
        //   setIsOpen(overlayController.isOpen);
        // }, [overlayController.isOpen]);

        return controller({
          ...overlayController,
          triggerRef: triggerRef as React.RefObject<TriggerElement>,
          close(param) {
            setIsOpen(false);
            overlayController.close(param);
          },
          unmount() {
            setIsOpen(false);
            overlayController.unmount();
          },
        });
      };
      return overlay.openAsync<T>(overridedController);
    },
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
          ({ isOpen, close, unmount, triggerRef }) => (
            <Modal
              isOpen={isOpen}
              onSubmit={close}
              unmount={unmount}
              title="Modal"
              description="description"
              triggerRef={triggerRef}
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
  triggerRef: React.RefObject<HTMLElement>;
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

  const afterUnmount = useCallback(() => {
    window.requestAnimationFrame(() => {
      Promise.allSettled(
        contentRef.current
          ?.getAnimations()
          .map((animation) => animation.finished) ?? []
      ).then(unmount);
    });
  }, [unmount]);

  const handleClose = useCallback(() => {
    onSubmit(null);
    afterUnmount();
  }, [onSubmit, afterUnmount]);

  //autofocus
  useEffect(() => {
    const contentElement = contentRef.current;
    if (isOpen && contentElement) {
      tabbable(contentElement, { includeContainer: true }).at(0)?.focus();
    }
  }, [isOpen]);

  ///escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onSubmit(null);
        afterUnmount();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onSubmit, afterUnmount]);
  const idInput = useId();
  return (
    <Portal>
      <div
        className={`dimm ${isOpen ? "fade-in" : "fade-out"}`}
        aria-hidden="true"
        onClick={handleClose}
      />
      <FocusScope autoFocus contain restoreFocus>
        <div
          ref={contentRef}
          className={clsx("modal-dialog", isOpen ? "slide-in" : "slide-out")}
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
              afterUnmount();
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
              <textarea
                className="long-text"
                defaultValue={longText}
                disabled
              />
            </section>
            <section className="footer">
              <button type="button" onClick={handleClose}>
                Close
              </button>
              <button type="submit">Submit</button>
            </section>
          </form>
        </div>
      </FocusScope>
    </Portal>
  );
};
export default ModalFormPage;
