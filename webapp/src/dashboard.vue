<template>
  <div class="aio-container">
    <!-- Tampilan Aktif Modul (contoh: File Manager) -->
    <template v-if="activeModule">
      <div class="aio-subview-header">
        <Button size="small" @click="activeModule = null">
          <template #icon><ArrowLeftOutlined /></template>
          {{ $t("Back to AIO Modules") }}
        </Button>
        <span class="aio-subview-title">{{ activeModule.name }}</span>
        <Tag color="blue">{{ activeModule.category }}</Tag>
      </div>

      <FileManager v-if="activeModule.id === 'filemanager'" />

      <div v-else class="aio-placeholder">
        <Empty
          :description="`${activeModule.name} — ${$t('Module UI is ready to be connected to the backend controller.')}`"
        >
          <Button type="primary" @click="activeModule = null">
            {{ $t("Return to Module List") }}
          </Button>
        </Empty>
      </div>
    </template>

    <!-- Daftar Modul / Plugin yang Tersedia -->
    <template v-else>
      <div class="aio-header">
        <div>
          <h2 class="aio-title">{{ $t("Nginx UI AIO — Available Modules") }}</h2>
          <p class="aio-subtitle">
            {{ $t("Select a server management module below to open its workspace.") }}
          </p>
        </div>

        <div class="aio-filters">
          <Input
            v-model:value="searchQuery"
            :placeholder="$t('Search modules...')"
            allowClear
            style="width: 240px"
          >
            <template #prefix><SearchOutlined /></template>
          </Input>
        </div>
      </div>

      <div class="aio-category-bar">
        <Tag
          v-for="cat in categories"
          :key="cat"
          :color="selectedCategory === cat ? 'blue' : 'default'"
          class="aio-category-tag"
          @click="selectedCategory = cat"
        >
          {{ $t(cat) }}
        </Tag>
      </div>

      <div class="aio-grid">
        <Card
          v-for="mod in filteredModules"
          :key="mod.id"
          hoverable
          class="aio-card"
          @click="openModule(mod)"
        >
          <div class="aio-card-top">
            <div class="aio-card-icon">
              <component :is="mod.icon" />
            </div>
            <Tag :color="mod.status === 'ready' ? 'green' : 'orange'">
              {{ mod.status === "ready" ? $t("Active") : $t("Planned") }}
            </Tag>
          </div>

          <h3 class="aio-card-title">{{ mod.name }}</h3>
          <p class="aio-card-desc">{{ $t(mod.description) }}</p>

          <div class="aio-card-footer">
            <Tag>{{ $t(mod.category) }}</Tag>
            <Button type="link" size="small"> {{ $t("Open") }} → </Button>
          </div>
        </Card>
      </div>

      <Empty
        v-if="filteredModules.length === 0"
        :description="$t('No modules match your search filter.')"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { Component } from "vue";
import { useShared } from "@nginxui/plugin-sdk";
import FileManager from "./filemanager.vue";

const { Card, Button, Input, Tag, Empty } = window.NginxUI.shared.antdvNext;
const {
  FolderOpenOutlined,
  DatabaseOutlined,
  ClockCircleOutlined,
  CloudServerOutlined,
  SearchOutlined,
  ArrowLeftOutlined,
} = window.NginxUI.shared.antdvIcons;
const { computed, ref } = window.NginxUI.shared.vue;

interface AioModule {
  id: string;
  name: string;
  category: string;
  description: string;
  status: "ready" | "planned";
  icon: Component;
}

interface GettextLike {
  $gettext: (msgid: string) => string;
}

const shared = useShared();
const gettext = shared.gettext as GettextLike;
function $t(msgid: string): string {
  return gettext.$gettext(msgid);
}

const modules: AioModule[] = [
  {
    id: "filemanager",
    name: "File Manager",
    category: "Storage & Files",
    description:
      "Browse, edit with CodeMirror, upload, compress/extract archives, and manage file permissions safely.",
    status: "ready",
    icon: FolderOpenOutlined,
  },
  {
    id: "databasemanager",
    name: "Database Manager",
    category: "Database",
    description:
      "Manage MySQL, PostgreSQL, and SQLite connections, databases, users, privileges, and SQL queries.",
    status: "planned",
    icon: DatabaseOutlined,
  },
  {
    id: "crontab",
    name: "Crontab Manager",
    category: "Automation",
    description:
      "Create, schedule, enable/disable, and run Linux user cron jobs directly from the dashboard.",
    status: "planned",
    icon: ClockCircleOutlined,
  },
  {
    id: "cloudflared",
    name: "Cloudflared Tunnel",
    category: "Networking",
    description:
      "Configure and validate Cloudflare Tunnel ingress routing rules in config.yml with service reload.",
    status: "planned",
    icon: CloudServerOutlined,
  },
];

const categories = ["All", "Storage & Files", "Database", "Automation", "Networking"];
const selectedCategory = ref("All");
const searchQuery = ref("");
const activeModule = ref<AioModule | null>(null);

const filteredModules = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return modules.filter((m) => {
    const matchCat = selectedCategory.value === "All" || m.category === selectedCategory.value;
    const matchQuery =
      !q ||
      m.name.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q) ||
      m.category.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });
});

function openModule(mod: AioModule) {
  activeModule.value = mod;
}
</script>

<style scoped>
.aio-container {
  padding: 16px;
}

.aio-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.aio-title {
  margin: 0 0 4px;
  font-size: 20px;
  font-weight: 600;
  color: var(--ant-color-text);
}

.aio-subtitle {
  margin: 0;
  font-size: 13px;
  color: var(--ant-color-text-secondary);
}

.aio-category-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.aio-category-tag {
  cursor: pointer;
  user-select: none;
  padding: 2px 10px;
}

.aio-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.aio-card {
  border-radius: var(--ant-border-radius-lg);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.aio-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.aio-card-icon {
  font-size: 24px;
  color: var(--ant-color-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--ant-border-radius);
  background: var(--ant-color-primary-bg);
}

.aio-card-title {
  margin: 0 0 6px;
  font-size: 16px;
  font-weight: 600;
  color: var(--ant-color-text);
}

.aio-card-desc {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--ant-color-text-secondary);
}

.aio-card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 8px;
  border-top: 1px solid var(--ant-color-border-secondary);
}

.aio-subview-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ant-color-border-secondary);
}

.aio-subview-title {
  font-size: 16px;
  font-weight: 600;
}

.aio-placeholder {
  padding: 48px 16px;
  background: var(--ant-color-bg-container);
  border-radius: var(--ant-border-radius-lg);
}
</style>
