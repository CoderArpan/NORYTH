import {
  completeAnyWord,
  completeFromList,
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import type { LanguageId } from "@noryth/shared-types";

const kw = (words: string[]): Completion[] =>
  words.map((label) => ({ label, type: "keyword", boost: 1 }));

const tp = (words: string[]): Completion[] =>
  words.map((label) => ({ label, type: "type" }));

const fn = (words: string[]): Completion[] =>
  words.map((label) => ({ label, type: "function" }));

const prop = (words: string[]): Completion[] =>
  words.map((label) => ({ label, type: "property" }));

const snip = (template: string, label: string, detail?: string): Completion =>
  snippetCompletion(template, { label, type: "snippet", detail, boost: 2 });

const JS_TS_KEYWORDS = [
  "async", "await", "break", "case", "catch", "class", "const", "continue",
  "debugger", "default", "delete", "do", "else", "export", "extends", "false",
  "finally", "for", "from", "function", "if", "import", "in", "instanceof",
  "let", "new", "null", "of", "return", "static", "super", "switch", "this",
  "throw", "true", "try", "typeof", "undefined", "var", "void", "while", "yield",
];

const JS_TS_BUILTINS = [
  "Array", "Boolean", "Date", "Error", "JSON", "Map", "Math", "Number",
  "Object", "Promise", "RegExp", "Set", "String", "Symbol", "console.log",
  "console.error", "console.warn", "fetch", "parseInt", "parseFloat",
  "setTimeout", "setInterval", "clearTimeout", "clearInterval",
];

const JS_SNIPPETS = [
  snip("function ${name}(${params}) {\n\t${}\n}", "function", "function declaration"),
  snip("async function ${name}(${params}) {\n\t${}\n}", "async function", "async function"),
  snip("const ${name} = (${params}) => {\n\t${}\n};", "arrow", "arrow function"),
  snip("try {\n\t${}\n} catch (${err}) {\n\t${}\n}", "try", "try/catch block"),
  snip("console.log(${});", "log", "console.log"),
];

const TS_EXTRA_KEYWORDS = [
  "abstract", "as", "asserts", "declare", "enum", "implements", "interface",
  "is", "keyof", "namespace", "never", "override", "private", "protected",
  "public", "readonly", "satisfies", "type", "unknown",
];

const TS_EXTRA_TYPES = [
  "string", "number", "boolean", "object", "unknown", "never", "any", "void",
  "Record", "Partial", "Required", "Readonly", "Pick", "Omit", "Exclude", "Extract",
];

const JSX_SNIPPETS = [
  snip(
    "export function ${Component}(${props}) {\n\treturn (\n\t\t<div>${}</div>\n\t);\n}",
    "component",
    "React component",
  ),
  snip("useEffect(() => {\n\t${}\n}, [${deps}]);", "useEffect", "React useEffect"),
  snip("const [${state}, set${State}] = useState(${initial});", "useState", "React useState"),
];

const C_LIKE_TYPES = [
  "int", "long", "short", "char", "float", "double", "bool", "void",
  "size_t", "uint8_t", "uint16_t", "uint32_t", "uint64_t",
  "int8_t", "int16_t", "int32_t", "int64_t",
];

export const LANGUAGE_COMPLETIONS: Record<LanguageId, readonly Completion[]> = {
  rust: [
    ...kw([
      "as", "async", "await", "break", "const", "continue", "crate", "dyn",
      "else", "enum", "extern", "false", "fn", "for", "if", "impl", "in",
      "let", "loop", "match", "mod", "move", "mut", "pub", "ref", "return",
      "self", "Self", "static", "struct", "super", "trait", "true", "type",
      "unsafe", "use", "where", "while",
    ]),
    ...tp([
      "bool", "char", "str", "String", "Vec", "Option", "Result", "Box", "Rc", "Arc",
      "HashMap", "HashSet", "BTreeMap", "Path", "PathBuf", "i8", "i16", "i32", "i64",
      "i128", "isize", "u8", "u16", "u32", "u64", "u128", "usize", "f32", "f64",
    ]),
    ...fn(["println!", "eprintln!", "format!", "vec!", "dbg!", "panic!", "Some", "None", "Ok", "Err"]),
    snip("fn ${name}(${params}) -> ${ReturnType} {\n\t${}\n}", "fn", "function"),
    snip("pub fn ${name}(${params}) -> ${ReturnType} {\n\t${}\n}", "pub fn", "public function"),
    snip("struct ${Name} {\n\t${field}: ${Type},\n}", "struct", "struct definition"),
    snip("enum ${Name} {\n\t${Variant},\n}", "enum", "enum definition"),
    snip("match ${expr} {\n\t${pattern} => ${},\n\t_ => ${},\n}", "match", "match expression"),
    snip("#[test]\nfn ${test_name}() {\n\t${}\n}", "test", "unit test"),
  ],
  typescript: [
    ...kw([...JS_TS_KEYWORDS, ...TS_EXTRA_KEYWORDS]),
    ...tp(TS_EXTRA_TYPES),
    ...fn(JS_TS_BUILTINS),
    ...JS_SNIPPETS,
    snip("interface ${Name} {\n\t${key}: ${Type};\n}", "interface", "interface declaration"),
    snip("type ${Name} = ${Type};", "type", "type alias"),
  ],
  tsx: [
    ...kw([...JS_TS_KEYWORDS, ...TS_EXTRA_KEYWORDS]),
    ...tp([...TS_EXTRA_TYPES, "ReactNode", "FC", "JSX"]),
    ...fn([...JS_TS_BUILTINS, "useState", "useEffect", "useRef", "useMemo", "useCallback"]),
    ...JS_SNIPPETS,
    ...JSX_SNIPPETS,
  ],
  javascript: [...kw(JS_TS_KEYWORDS), ...fn(JS_TS_BUILTINS), ...JS_SNIPPETS],
  jsx: [
    ...kw(JS_TS_KEYWORDS),
    ...fn([...JS_TS_BUILTINS, "useState", "useEffect", "useRef", "useMemo", "useCallback"]),
    ...JS_SNIPPETS,
    ...JSX_SNIPPETS,
  ],
  python: [
    ...kw([
      "False", "None", "True", "and", "as", "assert", "async", "await", "break",
      "class", "continue", "def", "del", "elif", "else", "except", "finally",
      "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal",
      "not", "or", "pass", "raise", "return", "try", "while", "with", "yield",
      "match", "case", "self",
    ]),
    ...tp([
      "int", "float", "str", "bool", "list", "dict", "set", "tuple", "bytes",
      "object", "Any", "Optional", "Union", "Callable", "Iterable",
    ]),
    ...fn([
      "print", "len", "range", "enumerate", "zip", "map", "filter", "sorted",
      "reversed", "sum", "min", "max", "abs", "round", "open", "isinstance",
      "issubclass", "hasattr", "getattr", "setattr", "super", "type", "id",
      "input", "repr", "format", "any", "all",
    ]),
    snip("def ${name}(${params}):\n\t${pass}", "def", "function definition"),
    snip("async def ${name}(${params}):\n\t${pass}", "async def", "async function"),
    snip("class ${Name}:\n\tdef __init__(self${, params}):\n\t\t${pass}", "class", "class definition"),
    snip("if __name__ == \"__main__\":\n\t${main()}", "ifmain", "main guard"),
    snip("try:\n\t${}\nexcept ${Exception} as ${e}:\n\t${}", "try", "try/except block"),
    snip("for ${item} in ${iterable}:\n\t${}", "for", "for loop"),
    snip("with open(${path}, \"${r}\", encoding=\"utf-8\") as ${f}:\n\t${}", "with open", "open file"),
  ],
  go: [
    ...kw([
      "break", "case", "chan", "const", "continue", "default", "defer", "else",
      "fallthrough", "for", "func", "go", "goto", "if", "import", "interface",
      "map", "package", "range", "return", "select", "struct", "switch", "type",
      "var", "true", "false", "nil", "iota",
    ]),
    ...tp([
      "bool", "byte", "complex64", "complex128", "error", "float32", "float64",
      "int", "int8", "int16", "int32", "int64", "rune", "string",
      "uint", "uint8", "uint16", "uint32", "uint64", "uintptr", "any",
    ]),
    ...fn(["append", "cap", "clear", "close", "copy", "delete", "len", "make", "new", "panic", "recover", "fmt.Println", "fmt.Sprintf"]),
    snip("func ${name}(${params}) ${error} {\n\t${}\n}", "func", "function"),
    snip("if err != nil {\n\treturn ${err}\n}", "iferr", "error check"),
    snip("type ${Name} struct {\n\t${Field} ${Type}\n}", "struct", "struct definition"),
  ],
  cpp: [
    ...kw([
      "alignas", "alignof", "auto", "break", "case", "catch", "class", "const",
      "constexpr", "continue", "default", "delete", "do", "else", "enum",
      "explicit", "extern", "false", "for", "friend", "if", "inline", "mutable",
      "namespace", "new", "noexcept", "nullptr", "operator", "override", "private",
      "protected", "public", "return", "sizeof", "static", "struct", "switch",
      "template", "this", "throw", "true", "try", "typedef", "typename", "using",
      "virtual", "volatile", "while", "#include", "#define", "#pragma",
    ]),
    ...tp([...C_LIKE_TYPES, "std::string", "std::vector", "std::map", "std::unordered_map", "std::unique_ptr", "std::shared_ptr", "std::optional"]),
    ...fn(["std::cout", "std::cerr", "std::cin", "std::endl", "std::move", "std::make_unique", "std::make_shared", "printf", "malloc", "free"]),
    snip("int main(int argc, char* argv[]) {\n\t${}\n\treturn 0;\n}", "main", "main function"),
    snip("class ${Name} {\npublic:\n\t${Name}() = default;\nprivate:\n\t${}\n};", "class", "class definition"),
  ],
  java: [
    ...kw([
      "abstract", "assert", "break", "case", "catch", "class", "const", "continue",
      "default", "do", "else", "enum", "extends", "final", "finally", "for", "if",
      "implements", "import", "instanceof", "interface", "native", "new", "null",
      "package", "private", "protected", "public", "record", "return", "static",
      "super", "switch", "synchronized", "this", "throw", "throws", "true", "false",
      "try", "var", "void", "while",
    ]),
    ...tp(["boolean", "byte", "char", "double", "float", "int", "long", "short", "String", "List", "Map", "Set", "Optional", "Object"]),
    ...fn(["System.out.println", "System.err.println", "String.format", "Math.max", "Math.min"]),
    snip("public static void main(String[] args) {\n\t${}\n}", "psvm", "main method"),
    snip("System.out.println(${});", "sout", "println"),
  ],
  csharp: [
    ...kw([
      "abstract", "as", "async", "await", "base", "break", "case", "catch",
      "class", "const", "continue", "default", "delegate", "do", "else", "enum",
      "event", "explicit", "extern", "false", "finally", "fixed", "for", "foreach",
      "if", "implicit", "in", "interface", "internal", "is", "lock", "namespace",
      "new", "null", "object", "operator", "out", "override", "params", "private",
      "protected", "public", "readonly", "record", "ref", "return", "sealed",
      "sizeof", "static", "struct", "switch", "this", "throw", "true", "try",
      "typeof", "using", "var", "virtual", "void", "while", "yield",
    ]),
    ...tp(["bool", "byte", "char", "decimal", "double", "float", "int", "long", "sbyte", "short", "string", "uint", "ulong", "ushort", "Task", "List", "Dictionary"]),
    ...fn(["Console.WriteLine", "Console.ReadLine", "string.IsNullOrEmpty", "string.Join"]),
    snip("Console.WriteLine(${});", "cw", "Console.WriteLine"),
  ],
  kotlin: [
    ...kw([
      "abstract", "annotation", "as", "break", "by", "catch", "class", "companion",
      "const", "constructor", "continue", "crossinline", "data", "do", "else",
      "enum", "false", "final", "finally", "for", "fun", "if", "import", "in",
      "infix", "init", "inline", "inner", "interface", "internal", "is", "lateinit",
      "noinline", "null", "object", "open", "operator", "out", "override", "package",
      "private", "protected", "public", "reified", "return", "sealed", "super",
      "suspend", "this", "throw", "true", "try", "typealias", "val", "var",
      "vararg", "when", "while",
    ]),
    ...tp(["Any", "Boolean", "Byte", "Char", "Double", "Float", "Int", "Long", "Nothing", "Short", "String", "Unit", "List", "MutableList", "Map", "Set"]),
    ...fn(["println", "print", "listOf", "mutableListOf", "mapOf", "setOf", "let", "apply", "also", "run", "with"]),
    snip("fun ${name}(${params}): ${Unit} {\n\t${}\n}", "fun", "function"),
  ],
  scala: [
    ...kw([
      "abstract", "case", "catch", "class", "def", "do", "else", "extends",
      "false", "final", "finally", "for", "forSome", "given", "if", "implicit",
      "import", "lazy", "match", "new", "null", "object", "override", "package",
      "private", "protected", "return", "sealed", "super", "then", "this",
      "throw", "trait", "true", "try", "type", "using", "val", "var", "while",
      "with", "yield",
    ]),
    ...tp(["Any", "Boolean", "Byte", "Char", "Double", "Float", "Int", "Long", "Option", "Some", "None", "Either", "List", "Map", "Seq", "Set", "String", "Unit"]),
    ...fn(["println", "print", "require", "assert"]),
  ],
  dart: [
    ...kw([
      "abstract", "as", "assert", "async", "await", "break", "case", "catch",
      "class", "const", "continue", "default", "deferred", "do", "dynamic",
      "else", "enum", "export", "extends", "extension", "external", "factory",
      "false", "final", "finally", "for", "if", "implements", "import", "in",
      "is", "late", "library", "mixin", "new", "null", "on", "operator", "part",
      "required", "rethrow", "return", "sealed", "set", "show", "static", "super",
      "switch", "sync", "this", "throw", "true", "try", "typedef", "var", "void",
      "while", "with", "yield",
    ]),
    ...tp(["bool", "double", "int", "num", "String", "List", "Map", "Set", "Future", "Stream", "Object", "Widget", "BuildContext"]),
    ...fn(["print", "debugPrint", "setState"]),
  ],
  objectivec: [
    ...kw([
      "@interface", "@implementation", "@end", "@property", "@synthesize", "@protocol",
      "@selector", "@try", "@catch", "@finally", "@throw", "@autoreleasepool",
      "self", "super", "nil", "Nil", "YES", "NO", "id", "Class", "SEL", "BOOL",
      "if", "else", "for", "while", "do", "switch", "case", "default", "break",
      "continue", "return", "typedef", "struct", "enum", "const", "static",
      "#import", "#include", "#define",
    ]),
    ...tp([...C_LIKE_TYPES, "NSString", "NSArray", "NSMutableArray", "NSDictionary", "NSMutableDictionary", "NSObject", "NSInteger", "NSUInteger", "CGFloat"]),
    ...fn(["NSLog", "alloc", "init"]),
  ],
  swift: [
    ...kw([
      "actor", "as", "async", "await", "break", "case", "catch", "class",
      "continue", "default", "defer", "deinit", "do", "else", "enum", "extension",
      "fallthrough", "false", "fileprivate", "final", "for", "func", "guard",
      "if", "import", "in", "init", "inout", "internal", "is", "let", "mutating",
      "nil", "open", "operator", "override", "private", "protocol", "public",
      "repeat", "rethrows", "return", "self", "Self", "static", "struct",
      "subscript", "super", "switch", "throw", "throws", "true", "try",
      "typealias", "var", "where", "while",
    ]),
    ...tp(["Bool", "Character", "Double", "Float", "Int", "String", "Array", "Dictionary", "Set", "Optional", "Result", "Void"]),
    ...fn(["print", "debugPrint", "fatalError", "precondition"]),
    snip("func ${name}(${params}) -> ${Void} {\n\t${}\n}", "func", "function"),
    snip("guard let ${value} = ${optional} else {\n\treturn${}\n}", "guard", "guard let"),
  ],
  ruby: [
    ...kw([
      "BEGIN", "END", "alias", "and", "begin", "break", "case", "class", "def",
      "defined?", "do", "else", "elsif", "end", "ensure", "false", "for", "if",
      "in", "module", "next", "nil", "not", "or", "redo", "rescue", "retry",
      "return", "self", "super", "then", "true", "undef", "unless", "until",
      "when", "while", "yield", "require", "require_relative", "attr_reader",
      "attr_writer", "attr_accessor",
    ]),
    ...fn(["puts", "print", "p", "raise", "each", "map", "select", "reject", "reduce", "lambda", "proc"]),
    snip("def ${name}(${params})\n\t${}\nend", "def", "method definition"),
  ],
  lua: [
    ...kw([
      "and", "break", "do", "else", "elseif", "end", "false", "for", "function",
      "goto", "if", "in", "local", "nil", "not", "or", "repeat", "return",
      "then", "true", "until", "while",
    ]),
    ...fn([
      "print", "pairs", "ipairs", "next", "tonumber", "tostring", "type",
      "error", "pcall", "xpcall", "require", "setmetatable", "getmetatable",
      "table.insert", "table.remove", "string.format", "math.floor", "math.max",
    ]),
    snip("local function ${name}(${params})\n\t${}\nend", "function", "local function"),
  ],
  perl: [
    ...kw([
      "my", "our", "local", "sub", "if", "elsif", "else", "unless", "while",
      "until", "for", "foreach", "do", "next", "last", "redo", "return",
      "package", "use", "require", "strict", "warnings", "undef", "and", "or",
      "not", "eq", "ne", "lt", "gt", "le", "ge",
    ]),
    ...fn(["print", "say", "printf", "sprintf", "chomp", "chop", "split", "join", "push", "pop", "shift", "unshift", "die", "warn", "open", "close"]),
  ],
  r: [
    ...kw([
      "if", "else", "repeat", "while", "function", "for", "in", "next", "break",
      "TRUE", "FALSE", "NULL", "Inf", "NaN", "NA", "library", "require", "return",
    ]),
    ...fn([
      "c", "list", "data.frame", "matrix", "vector", "factor", "print", "cat",
      "paste", "paste0", "sprintf", "length", "nrow", "ncol", "dim", "str",
      "summary", "head", "tail", "mean", "median", "sum", "min", "max", "seq",
      "rep", "apply", "lapply", "sapply", "read.csv", "write.csv", "ggplot",
    ]),
  ],
  haskell: [
    ...kw([
      "case", "class", "data", "default", "deriving", "do", "else", "forall",
      "if", "import", "in", "infix", "infixl", "infixr", "instance", "let",
      "module", "newtype", "of", "qualified", "then", "type", "where",
    ]),
    ...tp(["Bool", "Char", "Double", "Either", "Float", "Int", "Integer", "IO", "Maybe", "Ordering", "String"]),
    ...fn(["map", "filter", "foldl", "foldr", "head", "tail", "length", "null", "pure", "return", "fmap", "putStrLn", "print", "show", "read"]),
  ],
  clojure: [
    ...kw([
      "def", "defn", "defn-", "defmacro", "defmulti", "defmethod", "defprotocol",
      "defrecord", "deftype", "fn", "if", "if-let", "when", "when-let", "cond",
      "case", "let", "loop", "recur", "do", "doseq", "dotimes", "for", "ns",
      "require", "import", "true", "false", "nil", "try", "catch", "finally", "throw",
    ]),
    ...fn(["println", "prn", "str", "map", "filter", "reduce", "apply", "assoc", "dissoc", "get", "get-in", "conj", "into", "first", "rest", "count"]),
  ],
  erlang: [
    ...kw([
      "after", "and", "andalso", "band", "begin", "bnot", "bor", "bsl", "bsr",
      "bxor", "case", "catch", "cond", "div", "end", "fun", "if", "let", "not",
      "of", "or", "orelse", "receive", "rem", "try", "when", "xor", "true", "false",
      "-module", "-export", "-import", "-record", "-define", "-ifdef", "-endif",
    ]),
    ...fn(["io:format", "lists:map", "lists:filter", "lists:foldl", "spawn", "self", "length", "hd", "tl"]),
  ],
  julia: [
    ...kw([
      "abstract", "baremodule", "begin", "break", "catch", "const", "continue",
      "do", "else", "elseif", "end", "export", "false", "finally", "for",
      "function", "global", "if", "import", "let", "local", "macro", "module",
      "mutable", "primitive", "quote", "return", "struct", "true", "try",
      "type", "using", "where", "while",
    ]),
    ...tp(["Any", "Bool", "Char", "Dict", "Float64", "Int64", "Nothing", "Set", "String", "Tuple", "Vector", "Matrix"]),
    ...fn(["println", "print", "length", "push!", "pop!", "append!", "map", "filter", "reduce", "collect", "range", "zeros", "ones"]),
    snip("function ${name}(${params})\n\t${}\nend", "function", "function definition"),
  ],
  groovy: [
    ...kw([
      "abstract", "as", "assert", "break", "case", "catch", "class", "const",
      "continue", "def", "default", "do", "else", "enum", "extends", "false",
      "final", "finally", "for", "if", "implements", "import", "in", "instanceof",
      "interface", "new", "null", "package", "private", "protected", "public",
      "return", "static", "super", "switch", "this", "throw", "throws", "trait",
      "true", "try", "void", "while",
    ]),
    ...fn(["println", "print", "each", "collect", "findAll", "pipeline", "agent", "stages", "stage", "steps", "sh"]),
  ],
  php: [
    ...kw([
      "abstract", "and", "array", "as", "break", "callable", "case", "catch",
      "class", "clone", "const", "continue", "declare", "default", "do", "echo",
      "else", "elseif", "empty", "enddeclare", "endfor", "endforeach", "endif",
      "endswitch", "endwhile", "enum", "extends", "false", "final", "finally",
      "fn", "for", "foreach", "function", "global", "if", "implements", "include",
      "include_once", "instanceof", "interface", "isset", "match", "namespace",
      "new", "null", "or", "print", "private", "protected", "public", "readonly",
      "require", "require_once", "return", "static", "switch", "throw", "trait",
      "true", "try", "unset", "use", "var", "while", "xor", "yield",
    ]),
    ...fn(["strlen", "count", "array_map", "array_filter", "array_merge", "json_encode", "json_decode", "var_dump", "implode", "explode"]),
    snip("function ${name}(${params}): ${void} {\n\t${}\n}", "function", "function"),
  ],
  sql: [
    ...kw([
      "SELECT", "FROM", "WHERE", "INSERT", "INTO", "VALUES", "UPDATE", "SET",
      "DELETE", "CREATE", "TABLE", "ALTER", "DROP", "INDEX", "VIEW", "JOIN",
      "INNER", "LEFT", "RIGHT", "FULL", "OUTER", "ON", "GROUP", "BY", "HAVING",
      "ORDER", "ASC", "DESC", "LIMIT", "OFFSET", "UNION", "ALL", "DISTINCT",
      "AS", "AND", "OR", "NOT", "IN", "IS", "NULL", "LIKE", "BETWEEN", "EXISTS",
      "CASE", "WHEN", "THEN", "ELSE", "END", "PRIMARY", "KEY", "FOREIGN",
      "REFERENCES", "DEFAULT", "UNIQUE", "CHECK", "CONSTRAINT", "BEGIN", "COMMIT",
      "ROLLBACK", "TRANSACTION",
    ]),
    ...tp(["INT", "INTEGER", "BIGINT", "SMALLINT", "TEXT", "VARCHAR", "CHAR", "BOOLEAN", "DATE", "TIMESTAMP", "NUMERIC", "DECIMAL", "REAL", "BLOB", "JSON", "JSONB", "UUID"]),
    ...fn(["COUNT", "SUM", "AVG", "MIN", "MAX", "COALESCE", "NULLIF", "CAST", "LOWER", "UPPER", "TRIM", "NOW"]),
    snip("SELECT ${*}\nFROM ${table}\nWHERE ${condition};", "SELECT", "SELECT query"),
  ],
  json: [
    ...kw(["true", "false", "null"]),
    snip("\"${key}\": \"${value}\"", "pair", "key-value string"),
    snip("\"${key}\": {\n\t${}\n}", "object", "nested object"),
    snip("\"${key}\": [\n\t${}\n]", "array", "nested array"),
  ],
  markdown: [
    snip("# ${Heading}\n\n${}", "h1", "Heading 1"),
    snip("## ${Heading}\n\n${}", "h2", "Heading 2"),
    snip("```${lang}\n${}\n```", "code", "Code block"),
    snip("[${text}](${url})", "link", "Markdown link"),
    snip("- [ ] ${task}", "todo", "Task checkbox"),
    snip("| ${Col 1} | ${Col 2} |\n| --- | --- |\n| ${} |  |", "table", "Markdown table"),
  ],
  html: [
    ...kw([
      "<!DOCTYPE html>", "html", "head", "body", "title", "meta", "link", "script",
      "style", "div", "span", "section", "article", "header", "footer", "nav",
      "main", "aside", "h1", "h2", "h3", "p", "a", "img", "ul", "ol", "li",
      "table", "thead", "tbody", "tr", "th", "td", "form", "input", "button",
      "label", "select", "option", "textarea",
    ]),
    ...prop(["class", "id", "href", "src", "alt", "type", "value", "placeholder", "name", "rel", "target", "disabled", "aria-label"]),
    snip("<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n\t<meta charset=\"UTF-8\" />\n\t<title>${Document}</title>\n</head>\n<body>\n\t${}\n</body>\n</html>", "html5", "HTML5 boilerplate"),
  ],
  css: [
    ...prop([
      "display", "position", "top", "right", "bottom", "left", "z-index",
      "flex", "flex-direction", "justify-content", "align-items", "gap", "grid",
      "grid-template-columns", "width", "height", "max-width", "min-height",
      "margin", "padding", "border", "border-radius", "background", "background-color",
      "color", "font-family", "font-size", "font-weight", "line-height",
      "text-align", "opacity", "overflow", "cursor", "transition", "transform",
      "box-shadow",
    ]),
    ...kw(["flex", "grid", "block", "inline-block", "none", "relative", "absolute", "fixed", "sticky", "center", "space-between", "inherit", "auto", "!important"]),
  ],
  xml: [
    snip("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<${root}>\n\t${}\n</${root}>", "xml", "XML document"),
    snip("<${tag}>${}</${tag}>", "tag", "XML element"),
  ],
  toml: [
    ...kw(["true", "false"]),
    snip("[${section}]\n${key} = \"${value}\"", "section", "TOML table"),
    snip("[[${array}]]\n${key} = \"${value}\"", "array-table", "TOML array of tables"),
  ],
  yaml: [
    ...kw(["true", "false", "null", "yes", "no"]),
    snip("${key}:\n  ${child}: ${value}", "map", "YAML mapping"),
    snip("${key}:\n  - ${item}", "list", "YAML list"),
  ],
  shell: [
    ...kw([
      "if", "then", "else", "elif", "fi", "case", "esac", "for", "while",
      "until", "do", "done", "in", "function", "select", "time", "export",
      "local", "readonly", "unset", "source", "return", "exit", "break",
      "continue", "true", "false",
    ]),
    ...fn([
      "echo", "printf", "read", "cd", "pwd", "ls", "mkdir", "rm", "cp", "mv",
      "cat", "grep", "sed", "awk", "find", "xargs", "curl", "jq", "chmod",
      "chown", "test", "set",
    ]),
    snip("#!/usr/bin/env bash\nset -euo pipefail\n\n${}", "shebang", "Bash script header"),
    snip("if [ ${condition} ]; then\n\t${}\nfi", "if", "if statement"),
  ],
  powershell: [
    ...kw([
      "if", "elseif", "else", "switch", "for", "foreach", "while", "do",
      "until", "break", "continue", "return", "function", "param", "begin",
      "process", "end", "try", "catch", "finally", "throw", "class", "enum",
      "$true", "$false", "$null", "$_", "$PSScriptRoot",
    ]),
    ...fn([
      "Write-Host", "Write-Output", "Write-Error", "Get-ChildItem", "Get-Content",
      "Set-Content", "Select-String", "Where-Object", "ForEach-Object",
      "Select-Object", "Test-Path", "New-Item", "Remove-Item", "Invoke-RestMethod",
      "ConvertFrom-Json", "ConvertTo-Json",
    ]),
    snip("function ${Verb-Noun} {\n\tparam(\n\t\t[string]$${Param}\n\t)\n\t${}\n}", "function", "PowerShell function"),
  ],
  dockerfile: [
    ...kw([
      "FROM", "AS", "RUN", "CMD", "LABEL", "MAINTAINER", "EXPOSE", "ENV",
      "ADD", "COPY", "ENTRYPOINT", "VOLUME", "USER", "WORKDIR", "ARG",
      "ONBUILD", "STOPSIGNAL", "HEALTHCHECK", "SHELL",
    ]),
    snip("FROM ${node:22-alpine}\nWORKDIR /app\nCOPY . .\nRUN ${npm ci}\nCMD [\"${npm}\", \"start\"]", "dockerfile", "Basic Dockerfile"),
  ],
  cmake: [
    ...kw([
      "cmake_minimum_required", "project", "add_executable", "add_library",
      "target_link_libraries", "target_include_directories", "target_compile_definitions",
      "target_compile_options", "find_package", "include", "set", "unset",
      "option", "if", "elseif", "else", "endif", "foreach", "endforeach",
      "function", "endfunction", "macro", "endmacro", "message", "install",
    ]),
    snip("cmake_minimum_required(VERSION ${3.20})\nproject(${MyProject})\n\nadd_executable(${app} ${main.cpp})", "cmake", "CMakeLists template"),
  ],
  protobuf: [
    ...kw([
      "syntax", "edition", "package", "import", "public", "weak", "option",
      "message", "enum", "service", "rpc", "returns", "stream", "oneof",
      "map", "repeated", "optional", "required", "reserved", "extend",
    ]),
    ...tp(["double", "float", "int32", "int64", "uint32", "uint64", "sint32", "sint64", "fixed32", "fixed64", "bool", "string", "bytes"]),
    snip("syntax = \"proto3\";\n\npackage ${pkg};\n\nmessage ${Name} {\n\tstring ${id} = 1;\n}", "proto3", "Proto3 message"),
  ],
  properties: [
    ...kw(["true", "false"]),
    snip("${KEY}=${value}", "kv", "key=value entry"),
  ],
  diff: [
    ...kw(["diff --git", "index", "---", "+++", "@@"]),
  ],
  nginx: [
    ...kw([
      "http", "server", "location", "upstream", "events", "listen", "server_name",
      "root", "index", "proxy_pass", "proxy_set_header", "proxy_http_version",
      "try_files", "return", "rewrite", "add_header", "ssl_certificate",
      "ssl_certificate_key", "error_log", "access_log", "gzip", "client_max_body_size",
    ]),
    snip("server {\n\tlisten 80;\n\tserver_name ${example.com};\n\n\tlocation / {\n\t\tproxy_pass http://${127.0.0.1:3000};\n\t}\n}", "server", "Nginx server block"),
  ],
  latex: [
    ...kw([
      "\\documentclass", "\\usepackage", "\\begin", "\\end", "\\section",
      "\\subsection", "\\subsubsection", "\\paragraph", "\\title", "\\author",
      "\\date", "\\maketitle", "\\tableofcontents", "\\textbf", "\\textit",
      "\\emph", "\\underline", "\\cite", "\\ref", "\\label", "\\includegraphics",
      "\\caption", "\\item", "\\frac", "\\sqrt", "\\sum", "\\int",
    ]),
    snip("\\begin{${env}}\n\t${}\n\\end{${env}}", "begin", "LaTeX environment"),
  ],
  plaintext: [],
};

export function createCompletionSource(language: LanguageId): CompletionSource {
  const staticList = LANGUAGE_COMPLETIONS[language] ?? [];
  const staticSource = staticList.length > 0 ? completeFromList(staticList) : null;

  return async (context: CompletionContext): Promise<CompletionResult | null> => {
    const [staticResult, wordResult] = await Promise.all([
      staticSource ? Promise.resolve(staticSource(context)) : Promise.resolve(null),
      Promise.resolve(completeAnyWord(context)),
    ]);

    if (!staticResult && !wordResult) return null;
    if (!staticResult) return wordResult;
    if (!wordResult) return staticResult;

    const seen = new Set(staticResult.options.map((o) => o.label));
    const mergedOptions = [
      ...staticResult.options,
      ...wordResult.options.filter((o) => !seen.has(o.label)),
    ];

    return {
      from: staticResult.from,
      to: staticResult.to,
      options: mergedOptions,
      validFor: staticResult.validFor,
    };
  };
}
