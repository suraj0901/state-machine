type Options = {
    [K in "a" | "b"]?: number;
} & {
    [key: string]: number | undefined;
};

const x: Options = {
    // try to autocomplete here in your mind: it should suggest "a" and "b"
    c: 3
};
