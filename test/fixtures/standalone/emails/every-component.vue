<script setup lang="ts">
// The packed Convex check renders the components that `welcome` does not use.
defineProps<{ url: string }>()
</script>

<template>
  <EEmail
    subject="Every component"
    lang="en"
    preview="Preview"
  >
    <template #head>
      <EFont
        font-family="Inter"
        fallback-font-family="sans-serif"
        :web-font="{ url: 'https://example.test/inter.woff2', format: 'woff2' }"
      />
    </template>
    <ESection>
      <ERow>
        <EColumn>
          <EImg
            src="https://example.test/logo.png"
            alt="Logo"
          />
        </EColumn>
        <EColumn>
          <ELink :href="url">
            Link
          </ELink>
          <ECodeInline>code</ECodeInline>
        </EColumn>
      </ERow>
    </ESection>
    <EHr />
    <EMarkdown :source="`# Title\n\n[Link](${url}) and \`code\`\n\n| A | B |\n| - | - |\n| 1 | 2 |`" />
  </EEmail>
</template>
