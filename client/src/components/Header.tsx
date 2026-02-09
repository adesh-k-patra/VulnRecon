import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NavLink } from "react-router-dom";

export const Header = () => {
    return (
        <header className="border-b bg-white sticky top-0 z-50">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" className="md:hidden">
                        <Menu className="h-5 w-5" />
                    </Button>
                    <h1 className="text-xl font-semibold text-gray-900">T-TAS</h1>
                </div>
                <nav className="hidden md:flex items-center gap-6">
                    <NavLink to="/" className="text-sm font-medium text-primary">Dashboard</NavLink>
                    <NavLink to="#" className="text-sm text-gray-600 hover:text-gray-900">Settings</NavLink>
                </nav>
            </div>
        </header>
    );
};