import { navigate } from "./router";

type Props = React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export default function Link({ href, onClick, children, ...rest }: Props) {
  const [path] = href.split("?");
  return (
    <a
      {...rest}
      href={path === "/" ? "#" : "#" + path.replace(/^\//, "")}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        navigate(href);
      }}
    >
      {children}
    </a>
  );
}
