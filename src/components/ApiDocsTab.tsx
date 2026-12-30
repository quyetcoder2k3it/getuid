"use client";

import React, { useMemo, useState } from "react";
import {
  Alert,
  App as AntdApp,
  Button,
  Card,
  Descriptions,
  Flex,
  Input,
  Segmented,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  theme,
} from "antd";
import type { TableColumnsType } from "antd";
import {
  ApiOutlined,
  CodeOutlined,
  CopyOutlined,
  KeyOutlined,
  PlayCircleOutlined,
} from "@ant-design/icons";

const { Text, Paragraph } = Typography;
const { TextArea } = Input;

type PlaygroundMode = "get_json" | "get_text" | "post_single" | "post_batch";
type ApiPlatform = "facebook" | "tiktok";

interface FieldDoc {
  key: string;
  field: string;
  type: string;
  desc: string;
}

const RESPONSE_FIELDS: FieldDoc[] = [
  {
    key: "uid",
    field: "data.uid",
    type: "string | null",
    desc: "UID chính tìm được (User ID, Page ID, Group ID hoặc Post ID).",
  },
  {
    key: "owner_uid",
    field: "data.owner_uid",
    type: "string | null",
    desc: "UID tài khoản chủ bài viết/ảnh (khi truyền link bài viết/ảnh).",
  },
  {
    key: "post_id",
    field: "data.post_id",
    type: "string | null",
    desc: "ID bài viết dạng số (nếu đầu vào là link bài viết pfbid/posts).",
  },
  {
    key: "photo_id",
    field: "data.photo_id",
    type: "string | null",
    desc: "ID ảnh dạng số (nếu bài viết đính kèm ảnh).",
  },
  {
    key: "name",
    field: "data.name",
    type: "string | null",
    desc: "Tên hiển thị / tiêu đề trang (nếu công khai).",
  },
  {
    key: "type",
    field: "data.type",
    type: "string | null",
    desc: "Loại đối tượng: profile | page | group | post | photo | video | event.",
  },
  {
    key: "profile_url",
    field: "data.profile_url",
    type: "string | null",
    desc: "Link rút gọn dạng https://fb.com/<uid>.",
  },
];

const FIELD_COLUMNS: TableColumnsType<FieldDoc> = [
  {
    title: "Trường",
    dataIndex: "field",
    width: 190,
    render: (v: string) => <Text code>{v}</Text>,
  },
  {
    title: "Kiểu dữ liệu",
    dataIndex: "type",
    width: 130,
    render: (v: string) => <Tag>{v}</Tag>,
  },
  {
    title: "Mô tả",
    dataIndex: "desc",
  },
];

export default function ApiDocsTab({
  defaultPlatform = "facebook",
}: {
  defaultPlatform?: ApiPlatform;
} = {}) {
  const { message } = AntdApp.useApp();
  const { token } = theme.useToken();

  const [platform, setPlatform] = useState<ApiPlatform>(defaultPlatform);
  const [mode, setMode] = useState<PlaygroundMode>("get_json");
  const [testUrl, setTestUrl] = useState(
    defaultPlatform === "tiktok"
      ? "https://www.tiktok.com/@tiktok"
      : "https://www.facebook.com/profile.php?id=4"
  );
  const [testBatch, setTestBatch] = useState(
    defaultPlatform === "tiktok"
      ? "https://www.tiktok.com/@tiktok\nhttps://www.tiktok.com/@khaby.lame"
      : "https://www.facebook.com/profile.php?id=4\nhttps://www.facebook.com/groups/123456789012345"
  );
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [responseMeta, setResponseMeta] = useState<{
    status: number;
    durationMs: number;
    body: string;
  } | null>(null);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  const copyCode = async (text: string, label = "mã mẫu") => {
    try {
      await navigator.clipboard.writeText(text);
      message.success(`Đã sao chép ${label}!`);
    } catch {
      message.error("Không thể sao chép vào clipboard.");
    }
  };

  const endpointPath =
    platform === "facebook" ? "/api/v1/uid" : "/api/v1/tiktok";

  const handlePlatformChange = (next: ApiPlatform) => {
    setPlatform(next);
    setResponseMeta(null);
    if (next === "tiktok") {
      setTestUrl("https://www.tiktok.com/@tiktok");
      setTestBatch(
        "https://www.tiktok.com/@tiktok\nhttps://www.tiktok.com/@khaby.lame"
      );
    } else {
      setTestUrl("https://www.facebook.com/profile.php?id=4");
      setTestBatch(
        "https://www.facebook.com/profile.php?id=4\nhttps://www.facebook.com/groups/123456789012345"
      );
    }
  };

  const handleRunTest = async () => {
    setLoading(true);
    const start = performance.now();

    try {
      const headers: Record<string, string> = {};
      if (apiKey.trim()) {
        headers["X-API-Key"] = apiKey.trim();
      }

      let res: Response;
      if (mode === "get_json" || mode === "get_text") {
        const params = new URLSearchParams({ url: testUrl.trim() });
        if (mode === "get_text") params.set("format", "text");
        res = await fetch(`${endpointPath}?${params.toString()}`, {
          method: "GET",
          headers,
        });
      } else if (mode === "post_single") {
        headers["Content-Type"] = "application/json";
        res = await fetch(endpointPath, {
          method: "POST",
          headers,
          body: JSON.stringify({ url: testUrl.trim() }),
        });
      } else {
        headers["Content-Type"] = "application/json";
        const urls = testBatch
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        res = await fetch(endpointPath, {
          method: "POST",
          headers,
          body: JSON.stringify({ urls }),
        });
      }

      const rawText = await res.text();
      let formatted = rawText;
      try {
        formatted = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // Plain text response
      }

      setResponseMeta({
        status: res.status,
        durationMs: Math.round(performance.now() - start),
        body: formatted,
      });
    } catch {
      message.error("Gọi API thất bại.");
    } finally {
      setLoading(false);
    }
  };

  const snippets = useMemo(() => {
    const sampleUrl =
      testUrl.trim() ||
      (platform === "tiktok"
        ? "https://www.tiktok.com/@tiktok"
        : "https://www.facebook.com/zuck");
    const encoded = encodeURIComponent(sampleUrl);
    const keyHeaderCurl = apiKey.trim()
      ? ` \\\n  -H "X-API-Key: ${apiKey.trim()}"`
      : "";
    const keyHeaderJs = apiKey.trim()
      ? `\n    "X-API-Key": "${apiKey.trim()}",`
      : "";
    const keyHeaderPy = apiKey.trim()
      ? `\n    "X-API-Key": "${apiKey.trim()}",`
      : "";
    const keyHeaderPhp = apiKey.trim()
      ? `\n    "X-API-Key: ${apiKey.trim()}",`
      : "";

    return {
      curl: `# 1) GET lấy JSON
curl -X GET "${origin}${endpointPath}?url=${encoded}"${keyHeaderCurl}

# 2) GET chỉ lấy chuỗi UID (tiện cho shell / Google Sheets)
curl -X GET "${origin}${endpointPath}?url=${encoded}&format=text"${keyHeaderCurl}

# 3) POST lấy hàng loạt (tối đa 50 link)
curl -X POST "${origin}${endpointPath}" \\
  -H "Content-Type: application/json"${keyHeaderCurl} \\
  -d '{"urls": ["${sampleUrl}", "https://www.facebook.com/profile.php?id=4"]}'`,

      js: `// Node.js / Browser / Extension
const res = await fetch("${origin}${endpointPath}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",${keyHeaderJs}
  },
  body: JSON.stringify({
    url: "${sampleUrl}",
    // hoặc dùng mảng: urls: ["link1", "link2"]
  }),
});

const json = await res.json();
console.log("UID:", json.data?.uid);
console.log("Owner UID:", json.data?.owner_uid);`,

      python: `import requests

resp = requests.post(
    "${origin}${endpointPath}",
    headers={
        "Content-Type": "application/json",${keyHeaderPy}
    },
    json={"url": "${sampleUrl}"},
    timeout=15,
)
data = resp.json()
print("UID:", data.get("data", {}).get("uid"))`,

      php: `<?php
$ch = curl_init("${origin}${endpointPath}");
curl_setopt_array($ch, [
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_POST => true,
  CURLOPT_HTTPHEADER => [
    "Content-Type: application/json",${keyHeaderPhp}
  ],
  CURLOPT_POSTFIELDS => json_encode(["url" => "${sampleUrl}"]),
]);
$response = curl_exec($ch);
curl_close($ch);

$result = json_decode($response, true);
echo $result["data"]["uid"] ?? "Not found";`,

      csharp: `using System.Net.Http.Json;

using var client = new HttpClient();
${apiKey.trim() ? `client.DefaultRequestHeaders.Add("X-API-Key", "${apiKey.trim()}");\n` : ""}var response = await client.PostAsJsonAsync(
    "${origin}${endpointPath}",
    new { url = "${sampleUrl}" }
);
var body = await response.Content.ReadAsStringAsync();
Console.WriteLine(body);`,
    };
  }, [origin, endpointPath, platform, testUrl, apiKey]);

  const codeBlockStyle: React.CSSProperties = {
    background: token.colorFillAlter,
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: 8,
    padding: 14,
    overflowX: "auto",
    fontSize: 13,
    lineHeight: 1.55,
    margin: 0,
  };

  return (
    <Flex vertical gap={20} style={{ paddingTop: 8 }}>
      <Alert
        type="info"
        showIcon
        title="Public REST API v1 cho Tool / Bot / Extension"
        description={
          <span>
            Hỗ trợ sẵn <strong>CORS</strong>, cả <strong>GET</strong> (JSON /
            Plain Text) và <strong>POST</strong> (đơn lẻ & hàng loạt tối đa 50
            link/request), giới hạn tần suất (Rate Limit) và xác thực{" "}
            <Text code>X-API-Key</Text> tùy chọn qua biến môi trường{" "}
            <Text code>API_KEYS</Text>.
          </span>
        }
      />

      {/* Platform selector */}
      <Flex align="center" justify="space-between" wrap="wrap" gap={10}>
        <Text strong>Chọn API muốn xem / test:</Text>
        <div className="segmented-scroll">
          <Segmented<ApiPlatform>
            value={platform}
            onChange={handlePlatformChange}
            options={[
              { label: "Facebook (/api/v1/uid)", value: "facebook" },
              { label: "TikTok (/api/v1/tiktok)", value: "tiktok" },
            ]}
          />
        </div>
      </Flex>

      {/* Endpoints summary */}
      <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
        <Descriptions.Item label="Endpoint">
          <Space size="small" wrap>
            <Tag color="green">GET</Tag>
            <Tag color="blue">POST</Tag>
            <Text
              code
              className="uid-mono"
              style={{ wordBreak: "break-all" }}
            >
              {origin}
              {endpointPath}
            </Text>
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => copyCode(`${origin}${endpointPath}`, "Endpoint")}
            />
          </Space>
        </Descriptions.Item>
        <Descriptions.Item label="Xác thực (Tùy chọn)">
          <Text code>X-API-Key</Text> / <Text code>Authorization: Bearer</Text>{" "}
          / <Text code>?api_key=</Text>
        </Descriptions.Item>
        <Descriptions.Item label="Rate Limit">
          Mặc định 60 req/phút (chỉnh bằng <Text code>API_RATE_LIMIT_PER_MIN</Text>)
        </Descriptions.Item>
        <Descriptions.Item label="Batch tối đa">
          50 link / 1 request POST (<Text code>{"{ urls: [...] }"}</Text>)
        </Descriptions.Item>
      </Descriptions>

      {/* Interactive Playground */}
      <Card
        size="small"
        title={
          <Space>
            <ApiOutlined style={{ color: token.colorPrimary }} />
            <span>Test API trực tiếp</span>
          </Space>
        }
      >
        <Flex vertical gap={12}>
          <Flex justify="space-between" wrap="wrap" gap={8} align="center">
            <div className="segmented-scroll">
              <Segmented<PlaygroundMode>
                value={mode}
                onChange={(val) => setMode(val)}
                options={[
                  { label: "GET (JSON)", value: "get_json" },
                  { label: "GET (Text)", value: "get_text" },
                  { label: "POST (1 link)", value: "post_single" },
                  { label: "POST (Batch)", value: "post_batch" },
                ]}
              />
            </div>
            <Input
              style={{ maxWidth: 260 }}
              prefix={<KeyOutlined />}
              placeholder="API Key (nếu có bật API_KEYS)"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              allowClear
            />
          </Flex>

          {mode === "post_batch" ? (
            <TextArea
              rows={3}
              value={testBatch}
              onChange={(e) => setTestBatch(e.target.value)}
              placeholder="Mỗi dòng 1 link Facebook..."
            />
          ) : (
            <Input
              value={testUrl}
              onChange={(e) => setTestUrl(e.target.value)}
              placeholder="https://www.facebook.com/..."
              onPressEnter={handleRunTest}
            />
          )}

          <Flex justify="flex-end">
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              loading={loading}
              onClick={handleRunTest}
            >
              Gửi Request
            </Button>
          </Flex>

          {responseMeta && (
            <Flex vertical gap={8}>
              <Flex justify="space-between" align="center">
                <Space>
                  <Tag
                    color={
                      responseMeta.status >= 200 && responseMeta.status < 300
                        ? "success"
                        : "error"
                    }
                  >
                    HTTP {responseMeta.status}
                  </Tag>
                  <Text type="secondary">{responseMeta.durationMs} ms</Text>
                </Space>
                <Button
                  size="small"
                  icon={<CopyOutlined />}
                  onClick={() => copyCode(responseMeta.body, "Response")}
                >
                  Copy Response
                </Button>
              </Flex>
              <pre className="uid-mono" style={codeBlockStyle}>
                {responseMeta.body}
              </pre>
            </Flex>
          )}
        </Flex>
      </Card>

      {/* Code snippets */}
      <Card
        size="small"
        title={
          <Space>
            <CodeOutlined style={{ color: token.colorPrimary }} />
            <span>Code mẫu tích hợp</span>
          </Space>
        }
      >
        <Tabs
          size="small"
          items={[
            { key: "curl", label: "cURL", code: snippets.curl },
            { key: "js", label: "JavaScript / Node", code: snippets.js },
            { key: "python", label: "Python", code: snippets.python },
            { key: "php", label: "PHP", code: snippets.php },
            { key: "csharp", label: "C#", code: snippets.csharp },
          ].map((item) => ({
            key: item.key,
            label: item.label,
            children: (
              <Flex vertical gap={8}>
                <Flex justify="flex-end">
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={() => copyCode(item.code, item.label)}
                  >
                    Copy {item.label}
                  </Button>
                </Flex>
                <pre className="uid-mono" style={codeBlockStyle}>
                  {item.code}
                </pre>
              </Flex>
            ),
          }))}
        />
      </Card>

      {/* Response fields */}
      <Card size="small" title="Cấu trúc dữ liệu trả về (JSON)">
        <Table<FieldDoc>
          columns={FIELD_COLUMNS}
          dataSource={RESPONSE_FIELDS}
          size="small"
          pagination={false}
          scroll={{ x: 600 }}
        />
        <Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0, fontSize: 13 }}>
          Mẹo: Để bật bảo vệ bằng API Key cho các đối tác đấu nối, tạo file{" "}
          <Text code>.env.local</Text> (tham khảo <Text code>.env.example</Text>) và
          khai báo <Text code>API_KEYS=key1,key2</Text>.
        </Paragraph>
      </Card>
    </Flex>
  );
}
