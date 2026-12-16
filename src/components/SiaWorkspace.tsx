"use client";

import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "@/hooks/useWorkspace";
import type { BootstrapPayload, ViewMode } from "@/lib/types";
import { BrandMemoryModal } from "./BrandMemoryModal";
import { ChatPane } from "./ChatPane";
import { OutputLibraryModal } from "./OutputLibraryModal";
import { Sidebar } from "./Sidebar";
import { SiaMark } from "./SiaMark";
import { ToastStack } from "./ToastStack";
import { WorkbenchPane, type WorkbenchTab } from "./WorkbenchPane";
import { CommandPalette, SettingsModal, TemplatesModal } from "./WorkspaceModals";

export function SiaWorkspace({ initialData }: { initialData: BootstrapPayload | null }) {
  const controller = useWorkspace(initialData);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>("artifact");
  const [drawerWorkbenchOpen, setDrawerWorkbenchOpen] = useState(false);

  const [brandOpen, setBrandOpen] = useState(false);
  const [outputsOpen, setOutputsOpen] = useState(false);
  const [outputsInitialId, setOutputsInitialId] = useState<string | undefined>();
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const openOutputs = useCallback((id?: string) => {
    setOutputsInitialId(id);
    setOutputsOpen(true);
  }, []);

  const openWorkbench = useCallback(
    (tab: WorkbenchTab = "artifact") => {
      setWorkbenchTab(tab);
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setDrawerWorkbenchOpen(true);
      } else if (viewMode === "focus") {
        setDrawerWorkbenchOpen(true);
      }
    },
    [viewMode],
  );

  // Global ⌘K / Ctrl+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (controller.loading) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-[#FAF9F6]">
        <div className="flex flex-col items-center gap-3">
          <SiaMark size="lg" className="animate-subtle-pulse" />
          <p className="text-[13px] text-[#71717A]">Loading SIA workspace…</p>
        </div>
      </div>
    );
  }

  const handleOpenSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setMobileSidebarOpen(true);
    } else {
      setSidebarOpen(true);
    }
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-white text-[#18181B]">
      {/* Desktop collapsible sidebar */}
      {sidebarOpen && (
        <div className="hidden h-full md:flex">
          <Sidebar
            controller={controller}
            onCollapse={() => setSidebarOpen(false)}
            onOpenBrand={() => setBrandOpen(true)}
            onOpenOutputs={() => openOutputs()}
            onOpenTemplates={() => setTemplatesOpen(true)}
            onOpenCommand={() => setCommandOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>
      )}

      {/* Mobile sidebar drawer */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-zinc-950/35 backdrop-blur-[1px] md:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileSidebarOpen(false);
          }}
        >
          <div className="h-full shadow-2xl">
            <Sidebar
              controller={controller}
              onCollapse={() => setMobileSidebarOpen(false)}
              onOpenBrand={() => {
                setMobileSidebarOpen(false);
                setBrandOpen(true);
              }}
              onOpenOutputs={() => {
                setMobileSidebarOpen(false);
                openOutputs();
              }}
              onOpenTemplates={() => {
                setMobileSidebarOpen(false);
                setTemplatesOpen(true);
              }}
              onOpenCommand={() => {
                setMobileSidebarOpen(false);
                setCommandOpen(true);
              }}
              onOpenSettings={() => {
                setMobileSidebarOpen(false);
                setSettingsOpen(true);
              }}
              onSelectConversation={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main content region: Split | Focus | Canvas */}
      <main className="flex h-full min-w-0 flex-1 overflow-hidden">
        {viewMode === "canvas" ? (
          <>
            <div className="flex h-full w-full min-w-0 lg:w-[390px] lg:shrink-0 xl:w-[420px]">
              <ChatPane
                controller={controller}
                viewMode={viewMode}
                onChangeViewMode={(m) => {
                  setViewMode(m);
                  setDrawerWorkbenchOpen(false);
                }}
                sidebarOpen={sidebarOpen}
                onOpenSidebar={handleOpenSidebar}
                onOpenWorkbench={openWorkbench}
                onOpenSettings={() => setSettingsOpen(true)}
                compact
              />
            </div>
            <div className="hidden h-full min-w-0 flex-1 lg:flex">
              <WorkbenchPane
                controller={controller}
                tab={workbenchTab}
                onChangeTab={setWorkbenchTab}
                onOpenBrand={() => setBrandOpen(true)}
                onOpenOutputs={openOutputs}
                expanded
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex h-full min-w-0 flex-1">
              <ChatPane
                controller={controller}
                viewMode={viewMode}
                onChangeViewMode={(m) => {
                  setViewMode(m);
                  setDrawerWorkbenchOpen(false);
                }}
                sidebarOpen={sidebarOpen}
                onOpenSidebar={handleOpenSidebar}
                onOpenWorkbench={openWorkbench}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </div>
            {viewMode === "split" && (
              <div className="hidden h-full w-[380px] shrink-0 lg:flex xl:w-[430px] 2xl:w-[470px]">
                <WorkbenchPane
                  controller={controller}
                  tab={workbenchTab}
                  onChangeTab={setWorkbenchTab}
                  onOpenBrand={() => setBrandOpen(true)}
                  onOpenOutputs={openOutputs}
                />
              </div>
            )}
          </>
        )}
      </main>

      {/* Slide-over workbench drawer (mobile/tablet or Focus mode) */}
      {drawerWorkbenchOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-zinc-950/30 backdrop-blur-[1px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerWorkbenchOpen(false);
          }}
        >
          <div className="h-full w-full max-w-[460px] shadow-2xl">
            <WorkbenchPane
              controller={controller}
              tab={workbenchTab}
              onChangeTab={setWorkbenchTab}
              onOpenBrand={() => {
                setDrawerWorkbenchOpen(false);
                setBrandOpen(true);
              }}
              onOpenOutputs={(id) => {
                setDrawerWorkbenchOpen(false);
                openOutputs(id);
              }}
              onClose={() => setDrawerWorkbenchOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      {brandOpen && <BrandMemoryModal open onClose={() => setBrandOpen(false)} controller={controller} />}
      {outputsOpen && (
        <OutputLibraryModal
          open
          onClose={() => setOutputsOpen(false)}
          controller={controller}
          initialOutputId={outputsInitialId}
          onOpenedInWorkspace={() => openWorkbench("artifact")}
        />
      )}
      {templatesOpen && <TemplatesModal open onClose={() => setTemplatesOpen(false)} controller={controller} />}
      {commandOpen && (
        <CommandPalette
          open
          onClose={() => setCommandOpen(false)}
          controller={controller}
          onChangeViewMode={(m) => {
            setViewMode(m);
            setDrawerWorkbenchOpen(false);
          }}
          onOpenBrand={() => setBrandOpen(true)}
          onOpenOutputs={openOutputs}
          onOpenTemplates={() => setTemplatesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}
      {settingsOpen && <SettingsModal open onClose={() => setSettingsOpen(false)} controller={controller} />}

      <ToastStack toasts={controller.toasts} onDismiss={controller.dismissToast} />
    </div>
  );
}
