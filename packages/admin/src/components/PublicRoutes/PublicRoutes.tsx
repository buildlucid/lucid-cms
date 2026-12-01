import type { JSX } from "@solidjs/web";
import type { Component } from "solid-js";
import AuthShell from "@/components/AuthShell/AuthShell";

interface PublicRoutesProps {
	children?: JSX.Element;
}

const PublicRoutes: Component<PublicRoutesProps> = (props) => {
	return <AuthShell width="wide">{props.children}</AuthShell>;
};

export default PublicRoutes;
