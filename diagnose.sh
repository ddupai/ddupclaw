#!/bin/bash

echo "=== Claude Code 启动诊断 ==="
echo ""

# 检查 1: Node 版本
echo "1. Node.js 版本:"
node --version
echo ""

# 检查 2: 编译文件
echo "2. 编译文件:"
if [ -f "dist/cli.js" ]; then
    echo "✅ dist/cli.js 存在"
    ls -lh dist/cli.js
else
    echo "❌ dist/cli.js 不存在，需要运行 npm run build"
fi
echo ""

# 检查 3: API Key
echo "3. API Key 配置:"
if [ -n "$ANTHROPIC_API_KEY" ]; then
    echo "✅ ANTHROPIC_API_KEY 已设置: ${ANTHROPIC_API_KEY:0:10}..."
else
    echo "❌ ANTHROPIC_API_KEY 未设置"
fi
echo ""

# 检查 4: GrowthBook
echo "4. GrowthBook 配置:"
if [ -n "$CLAUDE_CODE_DISABLE_GROWTHBOOK" ]; then
    echo "✅ CLAUDE_CODE_DISABLE_GROWTHBOOK=$CLAUDE_CODE_DISABLE_GROWTHBOOK"
else
    echo "⚠️  CLAUDE_CODE_DISABLE_GROWTHBOOK 未设置（可能导致网络请求延迟）"
fi
echo ""

# 检查 5: 目录权限
echo "5. 配置目录权限:"
if [ -d ~/.claude ]; then
    echo "✅ ~/.claude 目录存在"
    ls -ld ~/.claude
else
    echo "⚠️  ~/.claude 目录不存在"
fi
echo ""

# 检查 6: 网络连接
echo "6. 网络连接测试:"
if curl -s --connect-timeout 3 https://api.anthropic.com/ > /dev/null 2>&1; then
    echo "✅ 可以连接到 api.anthropic.com"
else
    echo "⚠️  无法连接到 api.anthropic.com（建议设置 CLAUDE_CODE_DISABLE_GROWTHBOOK=1）"
fi
echo ""

# 测试启动
echo "7. 测试快速启动（5秒超时）:"
export CLAUDE_CODE_DISABLE_GROWTHBOOK=1
timeout 5 node dist/cli.js --version 2>&1 || echo "❌ 启动超时或失败"
echo ""

echo "=== 诊断完成 ==="
echo ""
echo "建议的启动命令："
echo "export CLAUDE_CODE_DISABLE_GROWTHBOOK=1"
echo "export ANTHROPIC_API_KEY='your-api-key'"
echo "node dist/cli.js"
