<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { Clock3, House, RotateCcw, Store, Truck, UserRound, Utensils } from "@lucide/vue";

import { Map, MapMarker, MapRoute, MarkerContent } from "@/registry/map";
import { useResolvedTheme } from "@/registry/map/composables";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  buildRouteUrl,
  deliveryMeals,
  dropoff,
  mapView,
  pickup,
  routeStyle,
  type OsrmRouteData,
} from "./data";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDistance(meters?: number) {
  if (!meters) return "--";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatDuration(seconds?: number) {
  if (!seconds) return "--";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const routeData = ref<OsrmRouteData | null>(null);
const loading = ref(true);
const progress = ref(0); // 0–1 animated fraction of the route covered

let intervalId: ReturnType<typeof setInterval> | null = null;

// ---------------------------------------------------------------------------
// Animation
// ---------------------------------------------------------------------------

const STEP = 0.004; // fraction per tick
const TICK_MS = 80; // ms per tick → full trip in ~20 s

function stopAnimation() {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

function startAnimation() {
  stopAnimation();
  progress.value = 0;
  intervalId = setInterval(() => {
    progress.value = Math.min(1, progress.value + STEP);
    if (progress.value >= 1) stopAnimation();
  }, TICK_MS);
}

function restart() {
  startAnimation();
}

// ---------------------------------------------------------------------------
// Route fetch
// ---------------------------------------------------------------------------

async function fetchRoute() {
  loading.value = true;
  try {
    const response = await fetch(buildRouteUrl(pickup, dropoff));
    const data = await response.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates) return;
    routeData.value = {
      coordinates: route.geometry.coordinates as [number, number][],
      duration: route.duration as number,
      distance: route.distance as number,
    };
  } catch (error) {
    console.error("Failed to fetch route:", error);
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  await fetchRoute();
  startAnimation();
});

onBeforeUnmount(() => {
  stopAnimation();
});

// ---------------------------------------------------------------------------
// Derived state
// ---------------------------------------------------------------------------

const progressCoordinates = computed(() => {
  const coords = routeData.value?.coordinates ?? [];
  const total = coords.length;
  if (total === 0) return [];
  const count = Math.max(2, Math.floor(total * progress.value));
  return coords.slice(0, count);
});

const courierPosition = computed(() => {
  const coords = progressCoordinates.value;
  return coords.length ? coords[coords.length - 1] : null;
});

const remainingDuration = computed(() => {
  const d = routeData.value?.duration;
  if (!d) return undefined;
  return d * (1 - progress.value);
});

const remainingDistance = computed(() => {
  const d = routeData.value?.distance;
  if (!d) return undefined;
  return d * (1 - progress.value);
});

const deliveryStatus = computed(() => {
  const p = progress.value;
  if (p < 0.05) return "Preparing order";
  if (p < 0.35) return "Picked up";
  if (p < 0.75) return "On the way";
  if (p < 1) return "Almost there";
  return "Delivered";
});

const isDelivered = computed(() => progress.value >= 1);

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

const resolvedTheme = useResolvedTheme(() => undefined);
const remainingRouteColor = computed(() =>
  resolvedTheme.value === "dark"
    ? routeStyle.remaining.color.dark
    : routeStyle.remaining.color.light,
);
</script>

<template>
  <div class="flex min-h-screen items-center justify-center p-8">
    <div class="bg-sidebar mx-auto grid w-[1200px] rounded-xl border md:grid-cols-[1.05fr_1fr]">
      <!-- Left panel -->
      <div class="flex flex-col p-5 md:p-6">
        <div class="space-y-1">
          <h3 class="text-2xl font-semibold tracking-tight">Track Delivery</h3>
          <p class="text-muted-foreground text-sm">Mon Feb 10 - 2-3 PM</p>
        </div>

        <!-- Status badge -->
        <div class="mt-3 flex items-center gap-2">
          <Badge
            :variant="isDelivered ? 'default' : 'secondary'"
            class="rounded-full px-3"
          >
            {{ deliveryStatus }}
          </Badge>
        </div>

        <!-- Order items card -->
        <Card class="mt-5">
          <CardHeader>
            <CardTitle class="font-medium">
              Order items ({{ deliveryMeals.length }})
            </CardTitle>
          </CardHeader>
          <CardContent class="space-y-5">
            <div
              v-for="meal in deliveryMeals"
              :key="meal.name"
              class="flex items-center gap-3"
            >
              <div class="bg-muted grid size-8 place-items-center rounded-full text-xs">
                <Utensils class="text-muted-foreground size-4" />
              </div>
              <div class="min-w-4 flex-1">
                <p class="truncate pb-1 text-sm font-medium">{{ meal.name }}</p>
                <p class="text-muted-foreground text-xs">{{ meal.price }}</p>
              </div>
              <Badge variant="secondary" class="h-6 rounded-full px-2.5">
                x{{ meal.quantity }}
              </Badge>
            </div>
            <div class="border-border/60 flex items-center justify-between border-t pt-3 text-sm">
              <span class="text-muted-foreground">Bundle total</span>
              <span class="font-medium">$189.00</span>
            </div>
          </CardContent>
        </Card>

        <!-- Info cards -->
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <Card>
            <CardContent class="space-y-2">
              <p class="text-muted-foreground text-sm">Pickup confirmed</p>
              <p class="text-sm font-medium">Mon, Feb 10 at 1:48 PM</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent class="space-y-2">
              <p class="text-muted-foreground text-sm">Remaining travel</p>
              <p class="text-sm font-medium">
                {{ formatDuration(remainingDuration) }}
                <span class="text-muted-foreground font-normal">
                  {{ " · " }}{{ formatDistance(remainingDistance) }}
                </span>
              </p>
            </CardContent>
          </Card>
        </div>

        <!-- Action buttons -->
        <div class="mt-6 flex flex-wrap items-center gap-2">
          <Button size="sm">
            <Clock3 />
            View timeline
          </Button>
          <Button variant="outline" size="sm">
            <UserRound />
            Contact courier
          </Button>
          <Button variant="ghost" size="sm" @click="restart">
            <RotateCcw />
            Restart
          </Button>
        </div>
      </div>

      <!-- Map panel -->
      <div class="relative h-[450px] overflow-hidden rounded-xl shadow-sm md:h-full">
        <Map
          :loading="loading"
          :map-options="{
            center: mapView.center,
            zoom: mapView.zoom,
            minZoom: mapView.minZoom,
            maxZoom: mapView.maxZoom,
          }"
        >
          <!-- Full (remaining) route -->
          <MapRoute
            id="delivery-full-route"
            :coordinates="routeData?.coordinates ?? []"
            :color="remainingRouteColor"
            :width="routeStyle.remaining.width"
            :opacity="routeStyle.remaining.opacity"
            :interactive="false"
          />

          <!-- Progress (covered) route -->
          <MapRoute
            id="delivery-progress-route"
            :coordinates="progressCoordinates"
            :color="routeStyle.progress.color"
            :width="routeStyle.progress.width"
            :opacity="routeStyle.progress.opacity"
            :interactive="false"
          />

          <!-- Courier marker -->
          <MapMarker
            v-if="courierPosition"
            :longitude="courierPosition[0]"
            :latitude="courierPosition[1]"
            :offset="[0, 10]"
          >
            <MarkerContent>
              <div
                class="relative grid size-9 place-items-center rounded-full shadow-md"
                :style="{ backgroundColor: routeStyle.progress.color }"
              >
                <Truck class="size-4 text-white" />
                <div class="bg-popover text-popover-foreground absolute bottom-full left-1/2 mb-2.5 -translate-x-1/2 rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap shadow-md">
                  {{ isDelivered ? "Delivered!" : `${formatDuration(remainingDuration)} away` }}
                  <span class="bg-popover absolute top-full left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-r border-b" />
                </div>
              </div>
            </MarkerContent>
          </MapMarker>

          <!-- Pickup marker -->
          <MapMarker :longitude="pickup.lng" :latitude="pickup.lat">
            <MarkerContent>
              <div class="grid size-7 place-items-center rounded-full bg-emerald-500 shadow-md">
                <Store class="size-3.5 text-white" />
              </div>
            </MarkerContent>
          </MapMarker>

          <!-- Dropoff marker -->
          <MapMarker :longitude="dropoff.lng" :latitude="dropoff.lat">
            <MarkerContent>
              <div class="grid size-7 place-items-center rounded-full bg-rose-500 shadow-md">
                <House class="size-3.5 text-white" />
              </div>
            </MarkerContent>
          </MapMarker>
        </Map>
      </div>
    </div>
  </div>
</template>
