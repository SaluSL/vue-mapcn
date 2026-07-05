<script setup lang="ts">
import { watch } from "vue";
import { Clock, MapPin, Phone, Search } from "@lucide/vue";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Store } from "../data";

const props = defineProps<{
  stores: Store[];
  query: string;
  selectedId: string | null;
}>();

const emit = defineEmits<{
  "update:query": [value: string];
  select: [id: string];
}>();

// Track button element refs keyed by store id for scroll-into-view
const itemRefs = new Map<string, HTMLButtonElement>();
function setItemRef(id: string, el: HTMLButtonElement | null) {
  if (el) itemRefs.set(id, el);
  else itemRefs.delete(id);
}

watch(
  () => props.selectedId,
  (id) => {
    if (!id) return;
    itemRefs.get(id)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  },
  { immediate: true },
);
</script>

<template>
  <Sidebar collapsible="offcanvas">
    <SidebarHeader class="gap-3 p-4">
      <div>
        <h2 class="text-foreground text-lg font-semibold tracking-tight">Find a store</h2>
        <p class="text-muted-foreground text-sm">
          {{ stores.length }} {{ stores.length === 1 ? "location" : "locations" }} near you
        </p>
      </div>
      <div class="relative">
        <Search class="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
        <Input
          :model-value="query"
          placeholder="Search name or address"
          class="bg-background pl-8"
          aria-label="Search stores"
          @update:model-value="emit('update:query', String($event))"
        />
      </div>
    </SidebarHeader>

    <SidebarSeparator class="mx-0" />

    <SidebarContent>
      <div v-if="stores.length === 0" class="text-muted-foreground p-6 text-center text-sm">
        No stores match your search.
      </div>
      <SidebarGroup v-else class="p-2">
        <SidebarMenu class="gap-1">
          <SidebarMenuItem v-for="store in stores" :key="store.id">
            <SidebarMenuButton
              :as-child="true"
              :is-active="store.id === selectedId"
              class="h-auto flex-col items-stretch gap-0 p-3"
            >
              <button
                type="button"
                :ref="(el) => setItemRef(store.id, el as HTMLButtonElement | null)"
                :aria-current="store.id === selectedId || undefined"
                @click="emit('select', store.id)"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-foreground font-medium">{{ store.name }}</span>
                  <span
                    :class="
                      cn(
                        'flex items-center gap-1.5 text-xs font-medium',
                        store.openNow ? 'text-foreground' : 'text-muted-foreground',
                      )
                    "
                  >
                    <span
                      :class="
                        cn('size-1.5 rounded-full', store.openNow ? 'bg-emerald-500' : 'bg-neutral-500')
                      "
                    />
                    {{ store.openNow ? "Open" : "Closed" }}
                  </span>
                </div>

                <div class="text-muted-foreground mt-2 space-y-1.5 text-xs font-normal tabular-nums">
                  <p class="flex items-center gap-1.5">
                    <MapPin class="size-3.5 shrink-0" />
                    {{ store.address }}, {{ store.neighborhood }}
                  </p>
                  <p class="flex items-center gap-1.5">
                    <Clock class="size-3.5 shrink-0" />
                    {{ store.hours }}
                  </p>
                  <p class="flex items-center gap-1.5">
                    <Phone class="size-3.5 shrink-0" />
                    {{ store.phone }}
                  </p>
                </div>
              </button>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
</template>
