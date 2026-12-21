// Adapted from shadcn/ui Sidebar (MIT). Use Tillgrove surfaces and Radix primitives.
import * as React from "react";
import * as Tooltip from "@radix-ui/react-tooltip";
import * as Dialog from "@radix-ui/react-dialog";
import { PanelLeftIcon, X } from "lucide-react";
import { useIsMobile } from "../../hooks/use-mobile";
const SIDEBAR_WIDTH = "240px",
  SIDEBAR_WIDTH_ICON = "60px";
const savedKey = "tillgrove:sidebar-open";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = React.useState(false);

  // This is the internal state of the sidebar.
  // We use openProp and setOpenProp for control from outside the component.
  const preferred = React.useCallback(() => {
    try {
      return localStorage.getItem(savedKey) !== "false" && defaultOpen;
    } catch {
      return defaultOpen;
    }
  }, [defaultOpen]);
  const [_open, _setOpen] = React.useState(
    () => window.innerWidth >= 1100 && preferred(),
  );
  React.useEffect(() => {
    const width = window.matchMedia("(min-width:1100px)");
    const adapt = () => _setOpen(width.matches && preferred());
    width.addEventListener("change", adapt);
    return () => width.removeEventListener("change", adapt);
  }, [preferred]);
  React.useEffect(() => {
    if (!isMobile) setOpenMobile(false);
  }, [isMobile]);
  const open = openProp ?? _open;
  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value;
      if (setOpenProp) {
        setOpenProp(openState);
      } else {
        _setOpen(openState);
      }

      if (window.innerWidth >= 1100)
        try {
          localStorage.setItem(savedKey, String(openState));
        } catch {
          /* session only */
        }
    },
    [setOpenProp, open],
  );

  // Helper to toggle the sidebar.
  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open);
  }, [isMobile, setOpen, setOpenMobile]);

  // Adds a keyboard shortcut to toggle the sidebar.
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !event.repeat &&
        !(
          event.target instanceof Element &&
          event.target.closest("input,textarea,select,[contenteditable=true]")
        ) &&
        !document.querySelector('[role="dialog"],[role="menu"]')
      ) {
        event.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  // We add a state so that we can do data-state="expanded" or "collapsed".
  // This makes it easier to style the sidebar with Tailwind classes.
  const state = open ? "expanded" : "collapsed";

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleSidebar,
    }),
    [state, open, setOpen, isMobile, openMobile, setOpenMobile, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <Tooltip.Provider delayDuration={300}>
        <div
          data-slot="sidebar-wrapper"
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH,
              "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
              ...style,
            } as React.CSSProperties
          }
          className={className}
          data-state={state}
          {...props}
        >
          {children}
        </div>
      </Tooltip.Provider>
    </SidebarContext.Provider>
  );
}

function Sidebar({
  children,
  collapsible = "icon",
}: {
  children: React.ReactNode;
  collapsible?: "icon";
}) {
  const { isMobile, openMobile, setOpenMobile, state } = useSidebar();
  if (isMobile)
    return (
      <Dialog.Root open={openMobile} onOpenChange={setOpenMobile}>
        <Dialog.Portal>
          <Dialog.Overlay className="modal-overlay" />
          <Dialog.Content
            aria-describedby={undefined}
            className="tg-sidebar drawer"
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              document.querySelector<HTMLButtonElement>(".tg-toggle")?.focus();
            }}
          >
            <Dialog.Title className="tg-sr">Workspace navigation</Dialog.Title>
            <Dialog.Close
              className="drawer-close"
              aria-label="Close navigation"
            >
              <X size={16} />
            </Dialog.Close>
            {children}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  return (
    <aside
      className="tg-sidebar"
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
    >
      {children}
    </aside>
  );
}
function SidebarTrigger() {
  const { toggleSidebar, open, isMobile, openMobile } = useSidebar();
  const expanded = isMobile ? openMobile : open;
  return (
    <button
      className="tg-toggle"
      aria-expanded={expanded}
      aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
      aria-keyshortcuts="Control+b"
      title="Toggle sidebar (Ctrl+B)"
      onClick={toggleSidebar}
    >
      <PanelLeftIcon size={18} />
    </button>
  );
}
function SidebarHeader({ children }: React.PropsWithChildren) {
  return <div data-sidebar="header">{children}</div>;
}
function SidebarFooter({ children }: React.PropsWithChildren) {
  return <div data-sidebar="footer">{children}</div>;
}
function SidebarContent({ children }: React.PropsWithChildren) {
  return (
    <nav data-sidebar="content" aria-label="Workspace tools">
      {children}
    </nav>
  );
}
function SidebarMenuButton({
  tooltip,
  isActive,
  ...props
}: React.ComponentProps<"button"> & { tooltip: string; isActive?: boolean }) {
  const { state, isMobile } = useSidebar();
  const button = (
    <button
      type="button"
      data-sidebar="menu-button"
      aria-label={tooltip}
      aria-current={isActive ? "page" : undefined}
      {...props}
    />
  );
  if (state !== "collapsed" || isMobile) return button;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tg-tip" side="right" sideOffset={10}>
          {tooltip}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export {
  Sidebar,
  SidebarProvider,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenuButton,
  SidebarTrigger,
  useSidebar,
};
