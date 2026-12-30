package main

import (
	"io/fs"
	"regexp"
	"strings"
	"testing"
)

var (
	literal = regexp.MustCompile(`'((?:[^'\\]|\\.)*)'`)
	// Texts that sit in a table and are translated where the table is used.
	tables = []*regexp.Regexp{
		regexp.MustCompile(`(?m)^(?:const (?:NAV|KINDS|LOGS|SECTIONS|TYPES) = \[|  \['\w+', '|  '\w+\.[\w.]+': '|const (?:CHANGES|ALARMS) = \{).*$`),
		regexp.MustCompile(`empty: '(?:[^'\\]|\\.)*'`),
	}
)

// text turns a JavaScript literal's inside into the text it stands for.
func text(s string) string {
	return strings.NewReplacer(`\'`, `'`, `\\`, `\`, `\u2019`, "\u2019", `\u2026`, "\u2026").Replace(s)
}

// firstArg returns the first argument of a call whose "(" is just before from, without
// what stands before a "?": in t(one ? 'A' : 'B') only A and B are texts.
func firstArg(src string, from int) string {
	depth, inText, start := 0, false, from
	for i := from; i < len(src); i++ {
		switch c := src[i]; {
		case inText:
			if c == '\\' {
				i++
			} else if c == '\'' {
				inText = false
			}
		case c == '\'':
			inText = true
		case strings.IndexByte("([{", c) >= 0:
			depth++
		case c == '?' && depth == 0:
			start = i
		case (strings.IndexByte(")]}", c) >= 0 || c == ',') && depth == 0:
			return src[start:i]
		case strings.IndexByte(")]}", c) >= 0:
			depth--
		}
	}
	return ""
}

// Every text of the console has a Turkish translation, and no translation is left over.
func TestTranslations(t *testing.T) {
	names, err := fs.Glob(webFiles, "web/*.js")
	if err != nil || len(names) < 5 {
		t.Fatalf("console scripts: %v %v", names, err)
	}
	used, all := map[string]string{}, ""
	call := regexp.MustCompile(`(?:^|[^\w.])t\(`)
	turkish := map[string]bool{}
	for _, name := range names {
		raw, _ := webFiles.ReadFile(name)
		src := string(raw)
		if name == "web/tr.js" {
			for _, m := range regexp.MustCompile(`'((?:[^'\\]|\\.)*)'\s*:\s*'(?:[^'\\]|\\.)+'`).FindAllStringSubmatch(src, -1) {
				if key := text(m[1]); turkish[key] {
					t.Errorf("%q is translated twice", key)
				} else {
					turkish[key] = true
				}
			}
			continue
		}
		all += src
		for _, at := range call.FindAllStringIndex(src, -1) {
			arg := firstArg(src, at[1])
			if strings.ContainsAny(literal.ReplaceAllString(arg, ""), "[{") {
				continue // looked up in a table
			}
			for _, m := range literal.FindAllStringSubmatch(arg, -1) {
				used[text(m[1])] = name
			}
		}
	}
	for key, name := range used {
		if !turkish[key] {
			t.Errorf("%s: no Turkish text for %q", name, key)
		}
	}
	plain := text(all)
	for key := range turkish {
		if used[key] == "" && !strings.Contains(plain, "'"+key+"'") {
			t.Errorf("web/tr.js: %q is not used any more", key)
		}
	}
	for _, table := range tables {
		for _, line := range table.FindAllString(all, -1) {
			for _, m := range literal.FindAllStringSubmatch(line, -1) {
				if key := text(m[1]); regexp.MustCompile(`^[A-Z]`).MatchString(key) && !turkish[key] {
					t.Errorf("no Turkish text for %q", key)
				}
			}
		}
	}
}

// Every sign-in provider the console offers has its logo, and a logo holds nothing but shapes:
// the RustDesk app gets the same files.
func TestProviderLogos(t *testing.T) {
	src, err := fs.ReadFile(webFiles, "web/providers.js")
	if err != nil {
		t.Fatal(err)
	}
	ids := regexp.MustCompile(`\{ id: '([a-z0-9]+)', label:`).FindAllStringSubmatch(string(src), -1)
	files, _ := fs.Glob(webFiles, "web/logos/*.svg")
	if len(ids) < 5 || len(ids) != len(files) {
		t.Fatalf("%d providers, %d logos", len(ids), len(files))
	}
	tag := regexp.MustCompile(`<(\w+)|\son\w+=|href`)
	for _, id := range ids {
		svg, err := fs.ReadFile(webFiles, "web/logos/"+id[1]+".svg")
		if err != nil {
			t.Errorf("no logo for %s", id[1])
			continue
		}
		for _, m := range tag.FindAllStringSubmatch(string(svg), -1) {
			if m[1] != "svg" && m[1] != "path" {
				t.Errorf("%s.svg holds %q", id[1], m[0])
			}
		}
	}
}
